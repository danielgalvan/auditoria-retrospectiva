from fastapi.testclient import TestClient
import pytest

from app.main import app
from app.routers.messages.audit import audit_messages_query as router_module
from app.security.session import require_authenticated_connection
from tests.audit_endpoint_helpers import authenticated_client, as_managed_connection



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
    monkeypatch.setattr(router_module, "managed_user_connection", as_managed_connection(lambda *_: connection))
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


@pytest.mark.parametrize("direction,selected", [("sent", "true"), ("received", "false")])
def test_messages_endpoint_forwards_account_filter_and_direction(monkeypatch, direction, selected):
    connection = Connection()
    calls = []
    monkeypatch.setattr(router_module, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(router_module, "get_audit_messages", lambda *args: calls.append(args) or [])
    with authenticated_client() as client:
        response = client.get(f"/audits/9885/messages?nr_seq_conta=13470&only_selected_account={selected}&direction={direction}&connection=OPS_Projetos")
    assert response.status_code == 200
    assert response.json() == []
    assert calls == [(connection, 9885, 13470, selected == "true", direction)]
    assert connection.closed is True


def test_message_query_failure_closes_connection(monkeypatch):
    connection = Connection()
    monkeypatch.setattr(router_module, "managed_user_connection", as_managed_connection(lambda *_: connection))
    def fail(*_):
        raise RuntimeError("consulta indisponível")
    monkeypatch.setattr(router_module, "get_audit_messages", fail)
    with authenticated_client() as client, pytest.raises(RuntimeError, match="consulta indisponível"):
        client.get("/audits/9885/messages?nr_seq_conta=13470&connection=OPS_Projetos")
    assert connection.closed is True
