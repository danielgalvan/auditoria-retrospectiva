from fastapi.testclient import TestClient

from app.security.session import require_authenticated_connection
from app.main import app
from app.routers.audit.workflow import audit_assumption_workflow as workflow_router

from tests.audit_endpoint_helpers import as_managed_connection


class FakeConnection:
    def __init__(self):
        self.closed = False

    def close(self):
        self.closed = True


def test_declining_assumption_keeps_audit_read_only_in_session(monkeypatch):
    connection = FakeConnection()
    session = {"connection": "OPS_Projetos", "username": "t3590"}
    received = []
    app.dependency_overrides[require_authenticated_connection] = lambda: session
    monkeypatch.setattr(workflow_router, "managed_user_connection", as_managed_connection(lambda *_: connection))

    def get_editability(_connection, _audit_number, _username, decision=None):
        received.append(decision)
        return {
            "requiresStartConfirmation": True,
            "readOnly": decision == "declined",
            "reasonCode": "ANALYSIS_NOT_STARTED" if decision == "declined" else "",
        }

    monkeypatch.setattr(
        workflow_router,
        "get_audit_editability",
        get_editability,
    )

    try:
        with TestClient(app) as client:
            response = client.post(
                "/audits/9885/start-analysis-decision"
                "?connection=OPS_Projetos&decision=declined"
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json()["reasonCode"] == "ANALYSIS_NOT_STARTED"
    assert session["audit_start_analysis_decisions"] == {"9885": "declined"}
    assert received == [None, "declined"]
    assert connection.closed is True


def test_starting_analysis_calls_oracle_interface_and_caches_technical_return(
    monkeypatch,
):
    connection = FakeConnection()
    session = {"connection": "OPS_Projetos", "username": "t3590"}
    app.dependency_overrides[require_authenticated_connection] = lambda: session
    monkeypatch.setattr(workflow_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        workflow_router,
        "get_audit_editability",
        lambda *_args: {
            "status": "Aguardando auditoria",
            "statusCode": "P",
            "responsibleGroup": 61,
            "responsibleUsername": "",
            "readOnly": False,
            "requiresStartConfirmation": True,
        },
    )
    called = {}
    monkeypatch.setattr(
        workflow_router,
        "assume_audit",
        lambda db_connection, audit_number, group_number, username: called.update(
            connection=db_connection,
            audit_number=audit_number,
            group_number=group_number,
            username=username,
        )
        or {"description": "", "returnType": "S"},
    )
    refreshed_audit = {
        "nrSeqAnalise": 9885,
        "status": "Em auditoria",
        "responsible": "t3590",
    }
    monkeypatch.setattr(
        workflow_router,
        "get_audit_list_data",
        lambda db_connection, nr_seq_analise, current_username: (
            [refreshed_audit]
            if db_connection is connection
            and nr_seq_analise == 9885
            and current_username == "t3590"
            else []
        ),
    )

    try:
        with TestClient(app) as client:
            response = client.post(
                "/audits/9885/start-analysis-decision?connection=OPS_Projetos&decision=started"
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert called == {
        "connection": connection,
        "audit_number": 9885,
        "group_number": 61,
        "username": "t3590",
    }
    assert session["audit_assumption_results"] == {
        "9885": {"description": "", "returnType": "S"}
    }
    assert response.json()["audit"] == refreshed_audit


def test_release_assumption_refreshes_the_audit(monkeypatch):
    connection = FakeConnection()
    session = {"connection": "OPS_Projetos", "username": "t3590", "establishment": 1}
    app.dependency_overrides[require_authenticated_connection] = lambda: session
    monkeypatch.setattr(workflow_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        workflow_router,
        "get_audit_editability",
        lambda *_: {
            "auditGroupSequence": 8772,
            "responsibleUsername": "t3590",
            "isResponsible": True,
        },
    )
    released = {}
    monkeypatch.setattr(
        workflow_router,
        "release_audit",
        lambda db_connection, group, username, audit, establishment: released.update(
            connection=db_connection,
            group=group,
            username=username,
            audit=audit,
            establishment=establishment,
        ),
    )
    monkeypatch.setattr(
        workflow_router,
        "get_audit_list_data",
        lambda *_args, **_kwargs: [{"nrSeqAnalise": 9885, "responsible": "—"}],
    )

    try:
        with TestClient(app) as test_client:
            response = test_client.delete(
                "/audits/9885/assumption?connection=OPS_Projetos"
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json()["audit"]["responsible"] == "—"
    assert released == {
        "connection": connection,
        "group": 8772,
        "username": "t3590",
        "audit": 9885,
        "establishment": 1,
    }


def test_start_analysis_rejects_audit_without_start_confirmation(monkeypatch):
    connection = FakeConnection()
    session = {"connection": "OPS_Projetos", "username": "t3590"}
    app.dependency_overrides[require_authenticated_connection] = lambda: session
    monkeypatch.setattr(workflow_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        workflow_router,
        "get_audit_editability",
        lambda *_: {"requiresStartConfirmation": False},
    )
    monkeypatch.setattr(
        workflow_router,
        "assume_audit",
        lambda *_: (_ for _ in ()).throw(AssertionError("Não deveria assumir")),
    )

    try:
        with TestClient(app) as client:
            response = client.post(
                "/audits/9885/start-analysis-decision"
                "?connection=OPS_Projetos&decision=started"
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 409
    assert connection.closed is True


def test_starting_analysis_requires_responsible_group(monkeypatch):
    connection = FakeConnection()
    session = {"connection": "OPS_Projetos", "username": "t3590"}
    app.dependency_overrides[require_authenticated_connection] = lambda: session
    monkeypatch.setattr(workflow_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        workflow_router,
        "get_audit_editability",
        lambda *_: {
            "requiresStartConfirmation": True,
            "responsibleGroup": None,
        },
    )
    monkeypatch.setattr(
        workflow_router,
        "assume_audit",
        lambda *_: (_ for _ in ()).throw(AssertionError("Não deveria assumir")),
    )

    try:
        with TestClient(app) as client:
            response = client.post(
                "/audits/9885/start-analysis-decision"
                "?connection=OPS_Projetos&decision=started"
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 409
    assert response.json()["detail"] == (
        "Não foi possível identificar o grupo responsável pela auditoria."
    )
    assert connection.closed is True


def test_release_assumption_rejects_user_who_is_not_responsible(monkeypatch):
    connection = FakeConnection()
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos",
        "username": "t3590",
    }
    monkeypatch.setattr(workflow_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        workflow_router,
        "get_audit_editability",
        lambda *_: {
            "auditGroupSequence": 8772,
            "responsibleUsername": "another-auditor",
            "isResponsible": False,
        },
    )
    monkeypatch.setattr(
        workflow_router,
        "release_audit",
        lambda *_: (_ for _ in ()).throw(AssertionError("Não deveria desvincular")),
    )

    try:
        with TestClient(app) as client:
            response = client.delete(
                "/audits/9885/assumption?connection=OPS_Projetos"
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 403
    assert connection.closed is True


def test_release_assumption_maps_oracle_failure_and_preserves_session_decision(
    monkeypatch,
):
    connection = FakeConnection()
    session = {
        "connection": "OPS_Projetos",
        "username": "t3590",
        "audit_start_analysis_decisions": {"9885": "started"},
    }
    app.dependency_overrides[require_authenticated_connection] = lambda: session
    monkeypatch.setattr(workflow_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        workflow_router,
        "get_audit_editability",
        lambda *_: {
            "auditGroupSequence": 8772,
            "responsibleUsername": "T3590",
            "isResponsible": True,
        },
    )
    monkeypatch.setattr(
        workflow_router,
        "release_audit",
        lambda *_: (_ for _ in ()).throw(RuntimeError("falha no Tasy")),
    )

    try:
        with TestClient(app) as client:
            response = client.delete(
                "/audits/9885/assumption?connection=OPS_Projetos"
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 502
    assert response.json()["detail"] == (
        "Não foi possível desvincular-se da auditoria. "
        "Atualize a análise e tente novamente."
    )
    assert session["audit_start_analysis_decisions"] == {"9885": "started"}
    assert connection.closed is True
