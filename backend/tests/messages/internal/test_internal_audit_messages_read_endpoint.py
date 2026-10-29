from app.routers.messages.internal import (
    internal_audit_messages_commands as internal_messages_commands,
    internal_audit_messages_queries as internal_messages_queries,
)
from .internal_audit_messages_endpoint_support import FakeConnection

from tests.audit_endpoint_helpers import as_managed_connection


def test_recipient_can_confirm_read_without_changing_audit_editability(
    client, monkeypatch
):
    connection = FakeConnection("Atendimento encerrado")
    received = {}
    monkeypatch.setattr(
        internal_messages_commands, "managed_user_connection", as_managed_connection(lambda *_: connection)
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
        internal_messages_commands, "managed_user_connection", as_managed_connection(lambda *_: connection)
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
        internal_messages_queries, "managed_user_connection", as_managed_connection(lambda *_: connection)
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
        internal_messages_queries, "managed_user_connection", as_managed_connection(lambda *_: connection)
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
