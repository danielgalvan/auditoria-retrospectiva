from fastapi.testclient import TestClient

from app.main import app
from app.routers import audit_forwarding as forwarding_router
from app.security.session import require_authenticated_connection
from app.services.audit_forwarding import forward_audit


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
        self.closed = False

    def cursor(self):
        return self.cursor_instance

    def commit(self):
        self.committed = True

    def rollback(self):
        pass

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


def test_forwarding_endpoint_validates_and_refreshes_audit(monkeypatch):
    connection = Connection()
    session = {"connection": "OPS_Projetos", "username": "t3590", "establishment": 1}
    app.dependency_overrides[require_authenticated_connection] = lambda: session
    monkeypatch.setattr(forwarding_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        forwarding_router,
        "get_audit_editability",
        lambda *_: {
            "status": "Em auditoria",
            "statusCode": "A",
            "responsibleGroup": 61,
            "responsibleUsername": "t3590",
            "isTechnicalGroup": True,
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
    monkeypatch.setattr(forwarding_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        forwarding_router,
        "get_audit_editability",
        lambda *_: {
            "status": "Em auditoria",
            "statusCode": "A",
            "responsibleGroup": 61,
            "responsibleUsername": "t3590",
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
