import pytest
from fastapi.testclient import TestClient

from app.security.session import require_authenticated_connection
from app.main import app
from app.routers.messages.internal import internal_audit_messages_commands as internal_messages_commands
from app.routers.messages.internal import internal_audit_messages_queries as internal_messages_queries
from app.services.messages.internal.internal_audit_message_errors import (
    InternalAuditMessageAccessError,
    NoEligibleMessageRecipientsError,
)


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
        internal_messages_queries, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        internal_messages_queries,
        "get_internal_audit_messages",
        lambda _, audit, username: received.update(audit=audit, username=username)
        or [
            {
                "sequence": 1,
                "isAuthor": True,
                "recipientCount": 1,
                "readCount": 1,
            }
        ],
    )

    response = client.get("/analyses/9741/internal-messages?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == [
        {"sequence": 1, "isAuthor": True, "recipientCount": 1, "readCount": 1}
    ]
    assert received == {"audit": 9741, "username": "t3590"}
    assert connection.closed is True


def test_get_internal_message_pending_count_is_scoped_to_analysis_and_session_user(
    client, monkeypatch
):
    connection = FakeConnection("Atendimento encerrado")
    received = {}
    monkeypatch.setattr(
        internal_messages_queries, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        internal_messages_queries,
        "get_internal_audit_message_notification_counts",
        lambda db_connection, audit, username: received.update(
            connection=db_connection, audit=audit, username=username
        )
        or {"pendingCount": 2, "receivedCount": 7},
    )

    response = client.get(
        "/analyses/9741/internal-messages/pending-count?connection=OPS_Projetos"
    )

    assert response.status_code == 200
    assert response.json() == {"pendingCount": 2, "receivedCount": 7}
    assert received == {"connection": connection, "audit": 9741, "username": "t3590"}
    assert connection.closed is True


def test_list_recipient_groups_uses_analysis_and_requires_editable_audit(
    client, monkeypatch
):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        internal_messages_queries, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        internal_messages_queries,
        "ensure_audit_route_editable",
        lambda db_connection, audit, session: received.update(
            guard_connection=db_connection,
            guard_audit=audit,
            username=session["username"],
        ),
    )
    monkeypatch.setattr(
        internal_messages_queries,
        "get_internal_audit_message_groups",
        lambda db_connection, audit, username: received.update(
            service_connection=db_connection,
            service_audit=audit,
            service_username=username,
        )
        or [{"id": 61, "name": "Grupo técnico"}],
    )

    response = client.get(
        "/analyses/9741/internal-messages/recipient-groups?connection=OPS_Projetos"
    )

    assert response.status_code == 200
    assert response.json() == [{"id": 61, "name": "Grupo técnico"}]
    assert received == {
        "guard_connection": connection,
        "guard_audit": 9741,
        "username": "t3590",
        "service_connection": connection,
        "service_audit": 9741,
        "service_username": "t3590",
    }
    assert connection.closed is True


def test_list_recipient_groups_rejects_read_only_audit(client, monkeypatch):
    connection = FakeConnection("Atendimento encerrado")
    monkeypatch.setattr(
        internal_messages_queries, "get_user_connection", lambda *_: connection
    )

    response = client.get(
        "/analyses/9741/internal-messages/recipient-groups?connection=OPS_Projetos"
    )

    assert response.status_code == 409
    assert "não pode ser editada" in response.json()["detail"]
    assert connection.closed is True


def test_list_recipient_users_returns_eligible_users(client, monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        internal_messages_queries, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        internal_messages_queries,
        "get_internal_audit_message_users",
        lambda db_connection, audit, username: received.update(
            connection=db_connection, audit=audit, username=username
        )
        or [{"username": "T3590", "displayName": "Daniel Galvan"}],
    )

    response = client.get(
        "/analyses/9741/internal-messages/recipient-users?connection=OPS_Projetos"
    )

    assert response.status_code == 200
    assert response.json() == [{"username": "T3590", "displayName": "Daniel Galvan"}]
    assert received == {"connection": connection, "audit": 9741, "username": "t3590"}
    assert connection.closed is True


@pytest.mark.parametrize(
    ("endpoint", "service_name"),
    [
        ("recipient-groups", "get_internal_audit_message_groups"),
        ("recipient-users", "get_internal_audit_message_users"),
    ],
)
def test_recipient_catalog_rejects_user_without_group_access(
    client, monkeypatch, endpoint, service_name
):
    connection = FakeConnection()
    monkeypatch.setattr(
        internal_messages_queries, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        internal_messages_queries, "ensure_audit_route_editable", lambda *_: None
    )

    def reject_access(*_args):
        raise InternalAuditMessageAccessError(
            "Você não pertence a nenhum grupo ativo desta auditoria."
        )

    monkeypatch.setattr(internal_messages_queries, service_name, reject_access)

    response = client.get(
        f"/analyses/9741/internal-messages/{endpoint}?connection=OPS_Projetos"
    )

    assert response.status_code == 403
    assert "grupo ativo" in response.json()["detail"]
    assert connection.closed is True


def test_create_internal_message_starts_as_a_draft(client, monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        internal_messages_commands, "get_user_connection", lambda *_: connection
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
        internal_messages_commands, "get_user_connection", lambda *_: connection
    )

    response = client.post(
        "/analyses/9741/internal-messages/77/release?connection=OPS_Projetos"
    )

    assert response.status_code == 409
    assert "não pode ser editada" in response.json()["detail"]


def test_only_the_author_can_release_or_cancel_an_internal_message(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        internal_messages_commands, "get_user_connection", lambda *_: connection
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
        internal_messages_commands, "get_user_connection", lambda *_: connection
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
        internal_messages_commands, "get_user_connection", lambda *_: connection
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
        internal_messages_commands, "get_user_connection", lambda *_: connection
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
        internal_messages_commands, "get_user_connection", lambda *_: connection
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
        internal_messages_commands, "get_user_connection", lambda *_: connection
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
        internal_messages_commands, "get_user_connection", lambda *_: connection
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
        internal_messages_commands, "get_user_connection", lambda *_: connection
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
        "get_user_connection",
        lambda *_: pytest.fail("não deve abrir conexão para payload inválido"),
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
        internal_messages_commands, "get_user_connection", lambda *_: connection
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
        internal_messages_commands, "get_user_connection", lambda *_: connection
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
        internal_messages_commands, "get_user_connection", lambda *_: connection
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
        internal_messages_commands, "get_user_connection", lambda *_: connection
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
        internal_messages_commands, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        internal_messages_commands,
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
        internal_messages_commands, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        internal_messages_commands,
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
        internal_messages_queries, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        internal_messages_queries,
        "get_internal_audit_message_recipients",
        lambda _, audit, sequence, username: (
            [
                {
                    "type": "user",
                    "id": "auditor1",
                    "username": "auditor1",
                    "displayName": "Auditor Um",
                    "readAt": None,
                    "readBy": None,
                },
                {
                    "type": "group",
                    "id": "61",
                    "username": None,
                    "displayName": "Grupo Enfermagem",
                    "readAt": "2026-09-25T10:12:00",
                    "readBy": "Auditor Um",
                }
            ]
            if (audit, sequence, username) == (9741, 77, "t3590")
            else []
        ),
    )

    response = client.get(
        "/analyses/9741/internal-messages/77/recipients?connection=OPS_Projetos"
    )

    assert response.status_code == 200
    assert response.json() == [
        {
            "type": "user",
            "id": "auditor1",
            "username": "auditor1",
            "displayName": "Auditor Um",
            "readAt": None,
            "readBy": None,
        },
        {
            "type": "group",
            "id": "61",
            "username": None,
            "displayName": "Grupo Enfermagem",
            "readAt": "2026-09-25T10:12:00",
            "readBy": "Auditor Um",
        },
    ]
    assert connection.closed is True


def test_non_author_cannot_query_recipient_read_statuses(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        internal_messages_queries, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        internal_messages_queries,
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
