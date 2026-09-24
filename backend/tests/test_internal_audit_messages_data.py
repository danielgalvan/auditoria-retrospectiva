from datetime import datetime
from unittest.mock import Mock

from app.services.internal_audit_messages_data import (
    cancel_internal_audit_message,
    create_internal_audit_message,
    get_internal_audit_messages,
    replace_internal_audit_message,
)


def test_get_internal_messages_calls_oracle_only_with_audit_and_user():
    created_at = datetime(2026, 9, 24, 10, 30)
    updated_at = datetime(2026, 9, 24, 11, 0)
    rows = [
        (7, None, "Mensagem", "S", "Daniel Galvan", "t3590", created_at, updated_at),
        (8, None, "Cancelada", "C", "Daniel Galvan", "t3590", created_at, updated_at),
        (9, 10, "Substituída", "T", "Daniel Galvan", "t3590", created_at, updated_at),
    ]
    result_cursor = Mock()
    result_cursor.fetchall.return_value = rows
    result = Mock()
    result.getvalue.return_value = result_cursor
    cursor = Mock()
    cursor.var.return_value = result
    connection = Mock()
    connection.cursor.return_value = cursor

    messages = get_internal_audit_messages(connection, 9885, "t3590")

    cursor.callproc.assert_called_once_with(
        "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER",
        [9885, "t3590", result],
    )
    assert messages == [
        {
            "sequence": 7,
            "replacementSequence": None,
            "message": "Mensagem",
            "released": True,
            "cancelled": False,
            "superseded": False,
            "author": "Daniel Galvan",
            "createdAt": created_at.isoformat(),
            "updatedAt": updated_at.isoformat(),
            "canEdit": True,
            "canRelease": False,
            "canDelete": False,
            "canCancel": True,
        },
        {
            "sequence": 8,
            "replacementSequence": None,
            "message": "Cancelada",
            "released": False,
            "cancelled": True,
            "superseded": False,
            "author": "Daniel Galvan",
            "createdAt": created_at.isoformat(),
            "updatedAt": updated_at.isoformat(),
            "canEdit": False,
            "canRelease": False,
            "canDelete": False,
            "canCancel": False,
        },
        {
            "sequence": 9,
            "replacementSequence": 10,
            "message": "Substituída",
            "released": False,
            "cancelled": False,
            "superseded": True,
            "author": "Daniel Galvan",
            "createdAt": created_at.isoformat(),
            "updatedAt": updated_at.isoformat(),
            "canEdit": False,
            "canRelease": False,
            "canDelete": False,
            "canCancel": False,
        },
    ]
    result_cursor.close.assert_called_once()
    cursor.close.assert_called_once()


def test_cancel_internal_message_calls_oracle_with_audit_sequence_and_user():
    cursor = Mock()
    connection = Mock()
    connection.cursor.return_value = cursor

    cancel_internal_audit_message(connection, 9885, 81, "t3590")

    cursor.callproc.assert_called_once_with(
        "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CANCELAR",
        [9885, 81, "t3590"],
    )
    connection.commit.assert_called_once()
    cursor.close.assert_called_once()


def test_replace_released_message_creates_a_new_draft_and_commits():
    new_sequence = Mock()
    new_sequence.getvalue.return_value = 91
    cursor = Mock()
    cursor.var.return_value = new_sequence
    connection = Mock()
    connection.cursor.return_value = cursor

    result = replace_internal_audit_message(
        connection, 9885, 81, "Texto corrigido", "t3590"
    )

    cursor.callproc.assert_called_once_with(
        "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.SUBSTITUIR",
        [9885, 81, "Texto corrigido", "t3590", new_sequence],
    )
    assert result == 91
    connection.commit.assert_called_once()
    cursor.close.assert_called_once()


def test_create_internal_message_calls_oracle_only_with_audit():
    sequence = Mock()
    sequence.getvalue.return_value = 81
    cursor = Mock()
    cursor.var.return_value = sequence
    connection = Mock()
    connection.cursor.return_value = cursor

    result = create_internal_audit_message(connection, 9885, "Mensagem", "t3590")

    cursor.callproc.assert_called_once_with(
        "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CRIAR",
        [9885, "Mensagem", "t3590", sequence],
    )
    assert result == 81
    connection.commit.assert_called_once()
    cursor.close.assert_called_once()
