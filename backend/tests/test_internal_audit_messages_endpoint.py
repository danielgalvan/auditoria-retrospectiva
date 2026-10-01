import pytest
from fastapi.testclient import TestClient

from app.security.session import require_authenticated_connection
from app.main import app
from app.routers import internal_audit_messages as internal_messages_model
from app.services.internal_audit_messages_data import NoEligibleMessageRecipientsError


class FakeConnection:
    def __init__(self, status="Em auditoria"):
        self.closed = False
        self.status = status

    def cursor(self):
        return FakeCursor(self.status)

    def close(self):
        self.closed = True


class FakeCursor:
    def var(self, _type):
        output = type("Output", (), {})()
        output.getvalue = lambda: output.value
        return output

    def callproc(self, _name, parameters):
        output = parameters[-1]
        read_only = "S" if self.status == "Atendimento encerrado" else "N"
        output.value = type(
            "Result",
            (),
            {
                "fetchone": lambda _: (
                    self.status,
                    "T" if read_only == "S" else "A",
                    None,
                    None,
                    "t3590",
                    None,
                    None,
                    "S",
                    None,
                    read_only,
                    "",
                    "",
                    "N",
                ),
                "close": lambda _: None,
            },
        )()

    def __init__(self, status):
        self.status = status

    def execute(self, *_args, **_kwargs):
        pass

    def close(self):
        pass


@pytest.fixture
def client():
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos",
        "username": "t3590",
    }
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_list_internal_messages_uses_only_the_analysis_and_user(client, monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        internal_messages_model, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        internal_messages_model,
        "get_internal_audit_messages",
        lambda _, audit, username: received.update(
            audit=audit, username=username
        )
        or [{"sequence": 1}],
    )

    response = client.get(
        "/analyses/9741/internal-messages?connection=OPS_Projetos"
    )

    assert response.status_code == 200
    assert response.json() == [{"sequence": 1}]
    assert received == {"audit": 9741, "username": "t3590"}
    assert connection.closed is True


def test_create_internal_message_starts_as_a_draft(client, monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        internal_messages_model, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        internal_messages_model,
        "create_internal_audit_message",
        lambda _, audit, message, username: received.update(
            audit=audit, message=message, username=username
        )
        or 77,
    )

    response = client.post(
        "/analyses/9741/internal-messages?connection=OPS_Projetos",
        json={"message": "Mensagem de teste"},
    )

    assert response.status_code == 200
    assert response.json() == {"sequence": 77, "released": False}
    assert received == {
        "audit": 9741,
        "message": "Mensagem de teste",
        "username": "t3590",
    }


def test_internal_message_changes_are_rejected_for_finalized_audit(client, monkeypatch):
    connection = FakeConnection("Atendimento encerrado")
    monkeypatch.setattr(
        internal_messages_model, "get_user_connection", lambda *_: connection
    )

    response = client.post(
        "/analyses/9741/internal-messages/77/release?connection=OPS_Projetos"
    )

    assert response.status_code == 409
    assert "não pode ser editada" in response.json()["detail"]


def test_only_the_author_can_release_or_cancel_an_internal_message(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        internal_messages_model, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        internal_messages_model,
        "release_internal_audit_message",
        lambda *_: (_ for _ in ()).throw(
            ValueError("Somente o autor pode liberar mensagens em rascunho.")
        ),
    )
    monkeypatch.setattr(
        internal_messages_model,
        "cancel_internal_audit_message",
        lambda *_: (_ for _ in ()).throw(
            ValueError("Somente o autor pode cancelar mensagens liberadas.")
        ),
    )

    release_response = client.post(
        "/analyses/9741/internal-messages/77/release?connection=OPS_Projetos"
    )
    cancel_response = client.post(
        "/analyses/9741/internal-messages/77/cancel?connection=OPS_Projetos"
    )

    assert release_response.status_code == 403
    assert cancel_response.status_code == 403


def test_cancel_internal_message_returns_cancelled_state(client, monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        internal_messages_model, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        internal_messages_model,
        "cancel_internal_audit_message",
        lambda _, audit, sequence, username: received.update(
            audit=audit, sequence=sequence, username=username
        ),
    )

    response = client.post(
        "/analyses/9741/internal-messages/77/cancel?connection=OPS_Projetos"
    )

    assert response.status_code == 200
    assert response.json() == {"cancelled": True, "sequence": 77}
    assert received == {"audit": 9741, "sequence": 77, "username": "t3590"}
    assert connection.closed is True


def test_replacing_released_message_creates_a_draft(client, monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        internal_messages_model, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        internal_messages_model,
        "replace_internal_audit_message",
        lambda _, audit, sequence, message, username: received.update(
            audit=audit, sequence=sequence, message=message, username=username
        )
        or 88,
    )

    response = client.post(
        "/analyses/9741/internal-messages/77/replace?connection=OPS_Projetos",
        json={"message": "Texto corrigido"},
    )

    assert response.status_code == 200
    assert response.json() == {
        "replacedSequence": 77,
        "sequence": 88,
        "released": False,
    }
    assert received == {
        "audit": 9741,
        "sequence": 77,
        "message": "Texto corrigido",
        "username": "t3590",
    }
    assert connection.closed is True


def test_only_author_can_replace_released_internal_message(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        internal_messages_model, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        internal_messages_model,
        "replace_internal_audit_message",
        lambda *_: (_ for _ in ()).throw(
            ValueError("Somente o autor pode substituir mensagens liberadas.")
        ),
    )

    response = client.post(
        "/analyses/9741/internal-messages/77/replace?connection=OPS_Projetos",
        json={"message": "Texto corrigido"},
    )

    assert response.status_code == 403
    assert "Somente o autor" in response.json()["detail"]


def test_update_internal_message_returns_updated_state(client, monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        internal_messages_model, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        internal_messages_model,
        "update_internal_audit_message",
        lambda db_connection, audit, sequence, message, username: received.update(
            connection=db_connection,
            audit=audit,
            sequence=sequence,
            message=message,
            username=username,
        ),
    )

    response = client.put(
        "/analyses/9741/internal-messages/77?connection=OPS_Projetos",
        json={"message": "Texto atualizado"},
    )

    assert response.status_code == 200
    assert response.json() == {"sequence": 77, "updated": True}
    assert received == {
        "connection": connection,
        "audit": 9741,
        "sequence": 77,
        "message": "Texto atualizado",
        "username": "t3590",
    }
    assert connection.closed is True


def test_update_internal_message_rejects_non_author(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        internal_messages_model, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        internal_messages_model,
        "update_internal_audit_message",
        lambda *_: (_ for _ in ()).throw(
            ValueError("Somente o autor pode alterar a mensagem.")
        ),
    )

    response = client.put(
        "/analyses/9741/internal-messages/77?connection=OPS_Projetos",
        json={"message": "Texto atualizado"},
    )

    assert response.status_code == 403
    assert "Somente o autor" in response.json()["detail"]
    assert connection.closed is True


def test_release_internal_message_returns_released_state(client, monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        internal_messages_model, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        internal_messages_model,
        "release_internal_audit_message",
        lambda db_connection, audit, sequence, username: received.update(
            connection=db_connection,
            audit=audit,
            sequence=sequence,
            username=username,
        ),
    )

    response = client.post(
        "/analyses/9741/internal-messages/77/release?connection=OPS_Projetos"
    )

    assert response.status_code == 200
    assert response.json() == {"sequence": 77, "released": True}
    assert received == {
        "connection": connection,
        "audit": 9741,
        "sequence": 77,
        "username": "t3590",
    }
    assert connection.closed is True


def test_release_without_eligible_recipients_returns_validation_error(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        internal_messages_model, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        internal_messages_model,
        "release_internal_audit_message",
        lambda *_: (_ for _ in ()).throw(
            NoEligibleMessageRecipientsError("Não há destinatários elegíveis.")
        ),
    )

    response = client.post(
        "/analyses/9741/internal-messages/77/release?connection=OPS_Projetos"
    )

    assert response.status_code == 422
    assert "Não há destinatários" in response.json()["detail"]
    assert connection.closed is True


def test_internal_message_delete_is_not_supported(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        internal_messages_model, "get_user_connection", lambda *_: connection
    )

    response = client.delete(
        "/analyses/9741/internal-messages/77?connection=OPS_Projetos"
    )

    assert response.status_code == 405
    assert connection.closed is False


def test_recipient_can_confirm_read_without_changing_audit_editability(
    client, monkeypatch
):
    connection = FakeConnection("Atendimento encerrado")
    received = {}
    monkeypatch.setattr(
        internal_messages_model, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        internal_messages_model,
        "confirm_internal_audit_message_read",
        lambda _, audit, sequence, username: received.update(
            audit=audit, sequence=sequence, username=username
        ),
    )

    response = client.post(
        "/analyses/9741/internal-messages/77/read?connection=OPS_Projetos"
    )

    assert response.status_code == 200
    assert response.json() == {"sequence": 77, "read": True}
    assert received == {"audit": 9741, "sequence": 77, "username": "t3590"}
    assert connection.closed is True


def test_non_recipient_cannot_confirm_read(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        internal_messages_model, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        internal_messages_model,
        "confirm_internal_audit_message_read",
        lambda *_: (_ for _ in ()).throw(
            ValueError(
                "A mensagem não está liberada para leitura ou você não é destinatário."
            )
        ),
    )

    response = client.post(
        "/analyses/9741/internal-messages/77/read?connection=OPS_Projetos"
    )

    assert response.status_code == 403
    assert "não é destinatário" in response.json()["detail"]
    assert connection.closed is True


def test_author_can_query_recipient_read_statuses(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        internal_messages_model, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        internal_messages_model,
        "get_internal_audit_message_recipients",
        lambda _, audit, sequence, username: [
            {
                "username": "auditor1",
                "displayName": "Auditor Um",
                "readAt": None,
            }
        ]
        if (audit, sequence, username) == (9741, 77, "t3590")
        else [],
    )

    response = client.get(
        "/analyses/9741/internal-messages/77/recipients?connection=OPS_Projetos"
    )

    assert response.status_code == 200
    assert response.json() == [
        {"username": "auditor1", "displayName": "Auditor Um", "readAt": None}
    ]
    assert connection.closed is True


def test_non_author_cannot_query_recipient_read_statuses(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        internal_messages_model, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        internal_messages_model,
        "get_internal_audit_message_recipients",
        lambda *_: (_ for _ in ()).throw(
            ValueError("Somente o autor pode consultar os destinatários.")
        ),
    )

    response = client.get(
        "/analyses/9741/internal-messages/77/recipients?connection=OPS_Projetos"
    )

    assert response.status_code == 403
    assert "Somente o autor" in response.json()["detail"]
    assert connection.closed is True
