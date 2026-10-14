from datetime import datetime
from unittest.mock import Mock

import oracledb
import pytest

from app.services.messages.internal.internal_audit_messages_queries import (
    get_internal_audit_message_notification_counts,
    get_internal_audit_messages,
)


def test_get_internal_messages_calls_oracle_only_with_analysis_and_user():
    created_at = datetime(2026, 9, 24, 10, 30)
    updated_at = datetime(2026, 9, 24, 11, 0)
    read_at = datetime(2026, 9, 24, 11, 15)
    rows = [
        (
            7,
            None,
            "Mensagem",
            "S",
            "Daniel Galvan",
            "t3590",
            created_at,
            updated_at,
            "N",
            None,
            2,
            1,
            "GROUP",
            0,
            0,
        ),
        (
            8,
            None,
            "Cancelada",
            "C",
            "Daniel Galvan",
            "outro",
            created_at,
            updated_at,
            "S",
            read_at,
            None,
            None,
            None,
            1,
            1,
        ),
        (
            9,
            10,
            "Cancelada com nova versão",
            "T",
            "Daniel Galvan",
            "t3590",
            created_at,
            updated_at,
            "N",
            None,
            0,
            0,
            None,
            0,
            0,
        ),
        (
            11,
            None,
            "Mensagem em grupos diferentes",
            "S",
            "Autora",
            "autor2",
            created_at,
            updated_at,
            "S",
            None,
            None,
            None,
            None,
            2,
            1,
        ),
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
            "author": "Daniel Galvan",
            "createdAt": created_at.isoformat(),
            "updatedAt": updated_at.isoformat(),
            "canEdit": True,
            "canRelease": False,
            "canCancel": True,
            "isAuthor": True,
            "isRecipient": False,
            "readAt": None,
            "recipientCount": 2,
            "readCount": 1,
            "recipientType": "GROUP",
            "groupRecipientCount": 0,
            "groupReadCount": 0,
            "canConfirmRead": False,
            "canViewRecipients": True,
        },
        {
            "sequence": 8,
            "replacementSequence": None,
            "message": "Cancelada",
            "released": False,
            "cancelled": True,
            "author": "Daniel Galvan",
            "createdAt": created_at.isoformat(),
            "updatedAt": updated_at.isoformat(),
            "canEdit": False,
            "canRelease": False,
            "canCancel": False,
            "isAuthor": False,
            "isRecipient": True,
            "readAt": read_at.isoformat(),
            "recipientCount": None,
            "readCount": None,
            "recipientType": None,
            "groupRecipientCount": 1,
            "groupReadCount": 1,
            "canConfirmRead": False,
            "canViewRecipients": False,
        },
        {
            "sequence": 9,
            "replacementSequence": 10,
            "message": "Cancelada com nova versão",
            "released": False,
            "cancelled": True,
            "author": "Daniel Galvan",
            "createdAt": created_at.isoformat(),
            "updatedAt": updated_at.isoformat(),
            "canEdit": False,
            "canRelease": False,
            "canCancel": False,
            "isAuthor": True,
            "isRecipient": False,
            "readAt": None,
            "recipientCount": 0,
            "readCount": 0,
            "recipientType": None,
            "groupRecipientCount": 0,
            "groupReadCount": 0,
            "canConfirmRead": False,
            "canViewRecipients": False,
        },
        {
            "sequence": 11,
            "replacementSequence": None,
            "message": "Mensagem em grupos diferentes",
            "released": True,
            "cancelled": False,
            "author": "Autora",
            "createdAt": created_at.isoformat(),
            "updatedAt": updated_at.isoformat(),
            "canEdit": False,
            "canRelease": False,
            "canCancel": False,
            "isAuthor": False,
            "isRecipient": True,
            "readAt": None,
            "recipientCount": None,
            "readCount": None,
            "recipientType": None,
            "groupRecipientCount": 2,
            "groupReadCount": 1,
            "canConfirmRead": True,
            "canViewRecipients": False,
        },
    ]
    result_cursor.close.assert_called_once()
    cursor.close.assert_called_once()


def test_get_internal_messages_maps_draft_permissions_and_optional_values():
    rows = [
        (
            21,
            None,
            "Rascunho",
            "N",
            None,
            "t3590",
            "criado em texto",
            None,
            "N",
            None,
        ),
        (
            22,
            None,
            None,
            "N",
            "Outro auditor",
            "outro",
            "criado em texto",
            "alterado em texto",
            "S",
            "lido em texto",
        ),
        (23, None, None, "N", None, None, None, None, "N", None),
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

    assert messages == [
        {
            "sequence": 21,
            "replacementSequence": None,
            "message": "Rascunho",
            "released": False,
            "cancelled": False,
            "author": "t3590",
            "createdAt": "criado em texto",
            "updatedAt": None,
            "canEdit": True,
            "canRelease": True,
            "canCancel": False,
            "isAuthor": True,
            "isRecipient": False,
            "readAt": None,
            "recipientCount": None,
            "readCount": None,
            "recipientType": None,
            "groupRecipientCount": 0,
            "groupReadCount": 0,
            "canConfirmRead": False,
            "canViewRecipients": False,
        },
        {
            "sequence": 22,
            "replacementSequence": None,
            "message": "",
            "released": False,
            "cancelled": False,
            "author": "Outro auditor",
            "createdAt": "criado em texto",
            "updatedAt": "alterado em texto",
            "canEdit": False,
            "canRelease": False,
            "canCancel": False,
            "isAuthor": False,
            "isRecipient": True,
            "readAt": "lido em texto",
            "recipientCount": None,
            "readCount": None,
            "recipientType": None,
            "groupRecipientCount": 0,
            "groupReadCount": 0,
            "canConfirmRead": False,
            "canViewRecipients": False,
        },
        {
            "sequence": 23,
            "replacementSequence": None,
            "message": "",
            "released": False,
            "cancelled": False,
            "author": "",
            "createdAt": None,
            "updatedAt": None,
            "canEdit": False,
            "canRelease": False,
            "canCancel": False,
            "isAuthor": False,
            "isRecipient": False,
            "readAt": None,
            "recipientCount": None,
            "readCount": None,
            "recipientType": None,
            "groupRecipientCount": 0,
            "groupReadCount": 0,
            "canConfirmRead": False,
            "canViewRecipients": False,
        },
    ]
    result_cursor.close.assert_called_once()
    cursor.close.assert_called_once()


def test_get_internal_messages_closes_main_cursor_when_package_fails():
    result = Mock()
    cursor = Mock()
    cursor.var.return_value = result
    cursor.callproc.side_effect = oracledb.DatabaseError("ORA-00942: teste")
    connection = Mock()
    connection.cursor.return_value = cursor

    with pytest.raises(oracledb.DatabaseError, match="ORA-00942"):
        get_internal_audit_messages(connection, 9885, "t3590")

    cursor.close.assert_called_once()
    result.getvalue.assert_not_called()


@pytest.mark.parametrize(
    ("pending_value", "received_value", "expected"),
    [
        (3, 5, {"pendingCount": 3, "receivedCount": 5}),
        (None, None, {"pendingCount": 0, "receivedCount": 0}),
    ],
)
def test_get_internal_message_notification_counts_use_analysis_and_session_user(
    pending_value, received_value, expected
):
    pending_output = Mock()
    pending_output.getvalue.return_value = pending_value
    received_output = Mock()
    received_output.getvalue.return_value = received_value
    cursor = Mock()
    cursor.var.side_effect = [pending_output, received_output]
    connection = Mock()
    connection.cursor.return_value = cursor

    count = get_internal_audit_message_notification_counts(connection, 9885, "t3590")

    assert cursor.var.call_count == 2
    assert all(call.args == (oracledb.NUMBER,) for call in cursor.var.call_args_list)
    cursor.callproc.assert_called_once_with(
        "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER_CONTAGENS_NOTIFICACAO",
        [9885, "t3590", pending_output, received_output],
    )
    assert count == expected
    connection.commit.assert_not_called()
    cursor.close.assert_called_once()
