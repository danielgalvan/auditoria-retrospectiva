from fastapi.testclient import TestClient

from app.main import app
from app.routers import audit_messages_query as router_module
from app.security.session import require_authenticated_connection


class Connection:
    def __init__(self):
        self.closed = False

    def close(self):
        self.closed = True


def test_message_logs_return_sent_and_received_values(monkeypatch):
    connection = Connection()
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos",
        "username": "t3590",
    }
    monkeypatch.setattr(router_module, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router_module,
        "get_sent_audit_message_logs",
        lambda _, sequence: [
            {"sequence": 1, "logs": [{"content": f"Envio {sequence}"}]}
        ],
    )
    monkeypatch.setattr(
        router_module,
        "get_received_audit_message_logs",
        lambda _, sequence: [
            {"sequence": 2, "logs": [{"content": f"Recebimento {sequence}"}]}
        ],
    )
    try:
        with TestClient(app) as client:
            sent = client.get(
                "/audits/9741/messages/sent/1104/logs?connection=OPS_Projetos"
            )
            received = client.get(
                "/audits/9741/messages/received/1365/logs?connection=OPS_Projetos"
            )
    finally:
        app.dependency_overrides.clear()
    assert sent.json()[0]["logs"][0]["content"] == "Envio 1104"
    assert received.json()[0]["logs"][0]["content"] == "Recebimento 1365"
    assert connection.closed is True
