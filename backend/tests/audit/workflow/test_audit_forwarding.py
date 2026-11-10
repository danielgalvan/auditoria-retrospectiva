from fastapi.testclient import TestClient
import pytest

from app.main import app
from app.routers.audit.workflow import audit_forwarding as forwarding_router
from app.security.session import require_authenticated_connection
from app.services.audit.workflow.audit_forwarding import forward_audit

from tests.audit_endpoint_helpers import as_managed_connection


class Cursor:
    def __init__(self):
        self.calls = []
        self.closed = False

    def callproc(self, name, params):
        self.calls.append((name, params))

    def close(self):
        self.closed = True


class Connection:
    def __init__(self):
        self.cursor_instance = Cursor()
        self.committed = False
        self.rolled_back = False
        self.closed = False

    def cursor(self):
        return self.cursor_instance

    def commit(self):
        self.committed = True

    def rollback(self):
        self.rolled_back = True

    def close(self):
        self.closed = True


def test_forward_audit_calls_oracle_action_package():
    connection = Connection()

    forward_audit(connection, "Encaminhar", 151, 9885, 61, "t3590", 1)

    assert connection.committed is True
    assert connection.cursor_instance.calls == [
        (
            "INTERFACE_AUDITORIA_ACOES_PCK.ENCAMINHAR",
            ["Encaminhar", 151, 9885, 61, "t3590", 1],
        )
    ]


def test_forward_audit_rolls_back_when_oracle_call_fails():
    connection = Connection()
    failure = RuntimeError("falha no package Oracle")

    def fail_callproc(_name, _params):
        raise failure

    connection.cursor_instance.callproc = fail_callproc

    with pytest.raises(RuntimeError, match="falha no package Oracle") as error:
        forward_audit(connection, "Encaminhar", 151, 9885, 61, "t3590", 1)
    assert error.value is failure

    assert connection.rolled_back is True
    assert connection.committed is False
    assert connection.cursor_instance.closed is True


def test_forwarding_endpoint_validates_and_refreshes_audit(monkeypatch):
    connection = Connection()
    session = {"connection": "OPS_Projetos", "username": "t3590", "establishment": 1}
    app.dependency_overrides[require_authenticated_connection] = lambda: session
    monkeypatch.setattr(forwarding_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        forwarding_router,
        "get_audit_editability",
        lambda *_: {
            "status": "Em auditoria",
            "statusCode": "A",
            "responsibleGroup": 61,
            "responsibleUsername": "t3590",
            "canForward": True,
        },
    )
    called = {}
    monkeypatch.setattr(
        forwarding_router,
        "forward_audit",
        lambda *args: called.update(args=args),
    )
    monkeypatch.setattr(
        forwarding_router,
        "get_audit_list_data",
        lambda *_args, **_kwargs: [{"nrSeqAnalise": 9885, "status": "Aguardando auditoria"}],
    )

    try:
        with TestClient(app) as client:
            response = client.post(
                "/audits/9885/forwarding?connection=OPS_Projetos&destination_group=151",
                json={"observation": "Teste"},
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json()["audit"]["status"] == "Aguardando auditoria"
    assert called["args"] == (connection, "Teste", 151, 9885, 61, "t3590", 1)
    assert connection.closed is True


def test_forwarding_endpoint_rejects_the_current_group(monkeypatch):
    connection = Connection()
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos",
        "username": "t3590",
    }
    monkeypatch.setattr(forwarding_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        forwarding_router,
        "get_audit_editability",
        lambda *_: {
            "status": "Em auditoria",
            "statusCode": "A",
            "responsibleGroup": 61,
            "responsibleUsername": "t3590",
            "canForward": True,
        },
    )

    try:
        with TestClient(app) as client:
            response = client.post(
                "/audits/9885/forwarding?connection=OPS_Projetos&destination_group=61",
                json={"observation": "Teste"},
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 409
    assert response.json()["detail"] == "Selecione um grupo diferente do grupo atual da auditoria."


def test_forwarding_endpoint_rejects_user_without_forwarding_permission(monkeypatch):
    connection = Connection()
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos",
        "username": "t3590",
        "establishment": 1,
    }
    monkeypatch.setattr(forwarding_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        forwarding_router,
        "get_audit_editability",
        lambda *_: {
            "status": "Em auditoria",
            "statusCode": "A",
            "responsibleGroup": 61,
            "responsibleUsername": "outro-auditor",
            "canForward": False,
        },
    )
    monkeypatch.setattr(
        forwarding_router,
        "forward_audit",
        lambda *_: (_ for _ in ()).throw(AssertionError("Não deveria encaminhar")),
    )

    try:
        with TestClient(app) as client:
            response = client.post(
                "/audits/9885/forwarding?connection=OPS_Projetos&destination_group=151",
                json={"observation": "Teste"},
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 403
    assert connection.closed is True


def test_forwarding_endpoint_maps_oracle_failure_to_bad_gateway(monkeypatch):
    connection = Connection()
    session = {
        "connection": "OPS_Projetos",
        "username": "t3590",
        "establishment": 1,
        "audit_start_analysis_decisions": {"9885": "started"},
    }
    app.dependency_overrides[require_authenticated_connection] = lambda: session
    monkeypatch.setattr(forwarding_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        forwarding_router,
        "get_audit_editability",
        lambda *_: {
            "status": "Em auditoria",
            "statusCode": "A",
            "responsibleGroup": 61,
            "responsibleUsername": "t3590",
            "canForward": True,
        },
    )
    monkeypatch.setattr(
        forwarding_router,
        "forward_audit",
        lambda *_: (_ for _ in ()).throw(RuntimeError("falha no Tasy")),
    )

    try:
        with TestClient(app) as client:
            response = client.post(
                "/audits/9885/forwarding?connection=OPS_Projetos&destination_group=151",
                json={"observation": "Teste"},
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 502
    assert response.json()["detail"] == (
        "Não foi possível encaminhar a auditoria. Atualize a análise e tente novamente."
    )
    assert session["audit_start_analysis_decisions"] == {"9885": "started"}
    assert connection.closed is True


def test_return_to_nursing_endpoint_calls_oracle_and_refreshes_audit(monkeypatch):
    connection = Connection()
    session = {
        "connection": "OPS_Projetos",
        "username": "t3590",
        "establishment": 4,
        "audit_start_analysis_decisions": {"9885": "started", "9000": "started"},
    }
    app.dependency_overrides[require_authenticated_connection] = lambda: session
    monkeypatch.setattr(
        forwarding_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        forwarding_router,
        "get_audit_editability",
        lambda *_: {
            "status": "Em auditoria",
            "statusCode": "A",
            "auditGroupSequence": 812,
            "isResponsible": True,
            "isMedicalGroup": True,
            "canForward": True,
        },
    )
    action_call = {}
    audit_event = {}
    monkeypatch.setattr(
        forwarding_router,
        "return_audit_to_nursing",
        lambda *args: action_call.update(args=args),
    )
    monkeypatch.setattr(
        forwarding_router,
        "record_audit_event",
        lambda *args, **kwargs: audit_event.update(args=args, kwargs=kwargs),
    )
    monkeypatch.setattr(
        forwarding_router,
        "get_audit_list_data",
        lambda *_args, **_kwargs: [{"nrSeqAnalise": 9885, "status": "Em auditoria"}],
    )

    try:
        with TestClient(app) as client:
            response = client.post("/audits/9885/return-to-nursing?connection=OPS_Projetos")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json() == {
        "audit": {"nrSeqAnalise": 9885, "status": "Em auditoria"}
    }
    assert action_call["args"] == (connection, 9885, 812, "t3590", 4)
    assert session["audit_start_analysis_decisions"] == {"9000": "started"}
    assert audit_event["kwargs"]["action"] == "audit_returned_to_nursing"
    assert connection.closed is True


@pytest.mark.parametrize(
    ("is_responsible", "is_medical_group"), [(False, True), (True, False)]
)
def test_return_to_nursing_endpoint_rejects_non_responsible_or_nonmedical_user(
    monkeypatch, is_responsible, is_medical_group
):
    connection = Connection()
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos",
        "username": "t3590",
        "establishment": 4,
    }
    monkeypatch.setattr(
        forwarding_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        forwarding_router,
        "get_audit_editability",
        lambda *_: {
            "auditGroupSequence": 812,
            "isResponsible": is_responsible,
            "isMedicalGroup": is_medical_group,
            "canForward": True,
        },
    )
    monkeypatch.setattr(
        forwarding_router,
        "return_audit_to_nursing",
        lambda *_: (_ for _ in ()).throw(AssertionError("Não deveria retornar")),
    )

    try:
        with TestClient(app) as client:
            response = client.post("/audits/9885/return-to-nursing?connection=OPS_Projetos")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 403
    assert connection.closed is True
