import pytest
from fastapi.testclient import TestClient

from app.auth import require_authenticated_connection
from app.main import app
from app.routers import internal_audit_messages as internal_messages_model


class FakeConnection:
    def __init__(self):
        self.closed = False

    def close(self):
        self.closed = True


@pytest.fixture
def client():
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos",
        "username": "t3590",
    }
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_list_internal_messages_uses_the_selected_audit_account_and_user(client, monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(internal_messages_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        internal_messages_model,
        "get_internal_audit_messages",
        lambda _, audit, account, username: received.update(
            audit=audit, account=account, username=username
        ) or [{"sequence": 1}],
    )

    response = client.get("/audits/9741/internal-messages?nr_seq_conta=12530&connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == [{"sequence": 1}]
    assert received == {"audit": 9741, "account": 12530, "username": "t3590"}
    assert connection.closed is True


def test_create_internal_message_starts_as_a_draft(client, monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(internal_messages_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        internal_messages_model,
        "create_internal_audit_message",
        lambda _, audit, account, message, username: received.update(
            audit=audit, account=account, message=message, username=username
        ) or 77,
    )

    response = client.post(
        "/audits/9741/internal-messages?nr_seq_conta=12530&connection=OPS_Projetos",
        json={"message": "Mensagem de teste"},
    )

    assert response.status_code == 200
    assert response.json() == {"sequence": 77, "released": False}
    assert received == {
        "audit": 9741,
        "account": 12530,
        "message": "Mensagem de teste",
        "username": "t3590",
    }


def test_only_the_author_can_release_or_delete_an_internal_message(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(internal_messages_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        internal_messages_model,
        "release_internal_audit_message",
        lambda *_: (_ for _ in ()).throw(ValueError("Somente o autor pode liberar mensagens em rascunho.")),
    )
    monkeypatch.setattr(
        internal_messages_model,
        "delete_internal_audit_message",
        lambda *_: (_ for _ in ()).throw(ValueError("Somente o autor pode excluir a mensagem.")),
    )

    release_response = client.post("/audits/9741/internal-messages/77/release?connection=OPS_Projetos")
    delete_response = client.delete("/audits/9741/internal-messages/77?connection=OPS_Projetos")

    assert release_response.status_code == 403
    assert delete_response.status_code == 403
