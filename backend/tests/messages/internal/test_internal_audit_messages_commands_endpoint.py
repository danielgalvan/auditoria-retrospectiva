import pytest

from app.routers.messages.internal import internal_audit_messages_commands as internal_messages_commands
from app.services.messages.internal.internal_audit_message_errors import (
    InternalAuditMessageAccessError,
    NoEligibleMessageRecipientsError,
)
from .internal_audit_messages_endpoint_support import FakeConnection

from tests.audit_endpoint_helpers import as_managed_connection


def test_create_internal_message_starts_as_a_draft(client, monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        internal_messages_commands, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        internal_messages_commands,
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
        internal_messages_commands, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )

    response = client.post(
        "/analyses/9741/internal-messages/77/release?connection=OPS_Projetos"
    )

    assert response.status_code == 409
    assert "não pode ser editada" in response.json()["detail"]


def test_only_the_author_can_release_or_cancel_an_internal_message(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        internal_messages_commands, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        internal_messages_commands,
        "release_internal_audit_message",
        lambda *_: (_ for _ in ()).throw(
            ValueError("Somente o autor pode liberar mensagens em rascunho.")
        ),
    )
    monkeypatch.setattr(
        internal_messages_commands,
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
        internal_messages_commands, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        internal_messages_commands,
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
        internal_messages_commands, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        internal_messages_commands,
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
        internal_messages_commands, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        internal_messages_commands,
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
        internal_messages_commands, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        internal_messages_commands,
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
        internal_messages_commands, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        internal_messages_commands,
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
        internal_messages_commands, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        internal_messages_commands,
        "release_internal_audit_message",
        lambda db_connection, audit, sequence, username, group_id, recipient_username: received.update(
            connection=db_connection,
            audit=audit,
            sequence=sequence,
            username=username,
            group_id=group_id,
            recipient_username=recipient_username,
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
        "group_id": None,
        "recipient_username": None,
    }
    assert connection.closed is True


def test_release_internal_message_can_target_selected_group(client, monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        internal_messages_commands, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        internal_messages_commands,
        "release_internal_audit_message",
        lambda db_connection, audit, sequence, username, group_id, recipient_username: received.update(
            connection=db_connection,
            audit=audit,
            sequence=sequence,
            username=username,
            group_id=group_id,
            recipient_username=recipient_username,
        ),
    )

    response = client.post(
        "/analyses/9741/internal-messages/77/release?connection=OPS_Projetos",
        json={"recipient_type": "group", "group_id": 61},
    )

    assert response.status_code == 200
    assert response.json() == {"sequence": 77, "released": True}
    assert received == {
        "connection": connection,
        "audit": 9741,
        "sequence": 77,
        "username": "t3590",
        "group_id": 61,
        "recipient_username": None,
    }
    assert connection.closed is True


@pytest.mark.parametrize(
    "payload",
    [
        {"recipient_type": "group"},
        {"recipient_type": "other"},
        {"recipient_type": "all", "group_id": 61},
        {"recipient_type": "group", "group_id": 0},
        {"recipient_type": "user"},
        {"recipient_type": "user", "username": "t3590", "group_id": 61},
    ],
)
def test_release_rejects_invalid_recipient_selection(client, monkeypatch, payload):
    monkeypatch.setattr(
        internal_messages_commands,
        "managed_user_connection",
        as_managed_connection(lambda *_: pytest.fail("não deve abrir conexão para payload inválido")),
    )

    response = client.post(
        "/analyses/9741/internal-messages/77/release?connection=OPS_Projetos",
        json=payload,
    )

    assert response.status_code == 422


def test_release_internal_message_can_target_selected_user(client, monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        internal_messages_commands, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        internal_messages_commands,
        "release_internal_audit_message",
        lambda db_connection, audit, sequence, username, group_id, recipient_username: received.update(
            connection=db_connection,
            audit=audit,
            sequence=sequence,
            username=username,
            group_id=group_id,
            recipient_username=recipient_username,
        ),
    )

    response = client.post(
        "/analyses/9741/internal-messages/77/release?connection=OPS_Projetos",
        json={"recipient_type": "user", "username": " t2222 "},
    )

    assert response.status_code == 200
    assert response.json() == {"sequence": 77, "released": True}
    assert received == {
        "connection": connection,
        "audit": 9741,
        "sequence": 77,
        "username": "t3590",
        "group_id": None,
        "recipient_username": "t2222",
    }
    assert connection.closed is True


def test_release_without_eligible_recipients_returns_validation_error(
    client, monkeypatch
):
    connection = FakeConnection()
    monkeypatch.setattr(
        internal_messages_commands, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        internal_messages_commands,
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


def test_release_rejects_user_without_group_access(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        internal_messages_commands, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        internal_messages_commands,
        "release_internal_audit_message",
        lambda *_: (_ for _ in ()).throw(
            InternalAuditMessageAccessError(
                "Você não pertence a nenhum grupo ativo desta auditoria."
            )
        ),
    )

    response = client.post(
        "/analyses/9741/internal-messages/77/release?connection=OPS_Projetos"
    )

    assert response.status_code == 403
    assert "grupo ativo" in response.json()["detail"]
    assert connection.closed is True


def test_internal_message_delete_is_not_supported(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        internal_messages_commands, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )

    response = client.delete(
        "/analyses/9741/internal-messages/77?connection=OPS_Projetos"
    )

    assert response.status_code == 405
    assert connection.closed is False
