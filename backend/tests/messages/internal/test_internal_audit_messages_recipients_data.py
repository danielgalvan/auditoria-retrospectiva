from datetime import datetime
from unittest.mock import Mock

import oracledb
import pytest

from app.services.messages.internal.internal_audit_message_errors import (
    InternalAuditMessageAccessError,
)
from app.services.messages.internal.internal_audit_messages_queries import (
    get_internal_audit_message_groups,
    get_internal_audit_message_recipients,
    get_internal_audit_message_users,
)


def test_get_message_recipients_returns_user_and_group_read_timestamps():
    read_at = datetime(2026, 9, 25, 10, 30)
    result_cursor = Mock()
    result_cursor.fetchall.return_value = [
        ("USER", "T3590", "T3590", "Daniel Galvan", read_at, None),
        ("USER", "T2222", "T2222", None, None, None),
        ("GROUP", "61", None, "Grupo de Auditoria", read_at, "Daniel Galvan"),
    ]
    result = Mock()
    result.getvalue.return_value = result_cursor
    cursor = Mock()
    cursor.var.return_value = result
    connection = Mock()
    connection.cursor.return_value = cursor

    recipients = get_internal_audit_message_recipients(connection, 9885, 81, "t3590")

    cursor.callproc.assert_called_once_with(
        "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER_DESTINATARIOS",
        [9885, 81, "t3590", result],
    )
    assert recipients == [
        {
            "type": "user",
            "id": "T3590",
            "username": "T3590",
            "displayName": "Daniel Galvan",
            "readAt": read_at.isoformat(),
            "readBy": None,
        },
        {
            "type": "user",
            "id": "T2222",
            "username": "T2222",
            "displayName": "T2222",
            "readAt": None,
            "readBy": None,
        },
        {
            "type": "group",
            "id": "61",
            "username": None,
            "displayName": "Grupo de Auditoria",
            "readAt": read_at.isoformat(),
            "readBy": "Daniel Galvan",
        },
    ]
    result_cursor.close.assert_called_once()
    cursor.close.assert_called_once()


def test_get_message_recipients_rejects_non_author_and_closes_cursors():
    cursor = Mock()
    cursor.callproc.side_effect = oracledb.DatabaseError("ORA-20008: não autor")
    connection = Mock()
    connection.cursor.return_value = cursor

    with pytest.raises(ValueError, match="Somente o autor"):
        get_internal_audit_message_recipients(connection, 9885, 81, "t3590")

    cursor.close.assert_called_once()


def test_get_recipient_groups_deduplicates_ids_and_trims_names():
    result_cursor = Mock()
    result_cursor.fetchall.return_value = [
        (61, "  Grupo técnico  "),
        (61, "Grupo técnico"),
        (72, "Grupo médico"),
    ]
    result = Mock()
    result.getvalue.return_value = result_cursor
    cursor = Mock()
    cursor.var.return_value = result
    connection = Mock()
    connection.cursor.return_value = cursor

    groups = get_internal_audit_message_groups(connection, 9885, "t3590")

    cursor.callproc.assert_called_once_with(
        "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER_GRUPOS_DESTINATARIOS",
        [9885, "t3590", result],
    )
    assert groups == [
        {"id": 61, "name": "Grupo técnico"},
        {"id": 72, "name": "Grupo médico"},
    ]
    result_cursor.close.assert_called_once()
    cursor.close.assert_called_once()


def test_get_recipient_users_deduplicates_usernames_and_uses_username_as_fallback():
    result_cursor = Mock()
    result_cursor.fetchall.return_value = [
        ("T3590", " Daniel Galvan "),
        ("t3590", "Daniel Galvan"),
        ("T2222", None),
        ("   ", "Usuário sem identificação"),
    ]
    result = Mock()
    result.getvalue.return_value = result_cursor
    cursor = Mock()
    cursor.var.return_value = result
    connection = Mock()
    connection.cursor.return_value = cursor

    users = get_internal_audit_message_users(connection, 9885, "t3590")

    cursor.callproc.assert_called_once_with(
        "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER_USUARIOS_DESTINATARIOS",
        [9885, "t3590", result],
    )
    assert users == [
        {"username": "T3590", "displayName": "Daniel Galvan"},
        {"username": "T2222", "displayName": "T2222"},
    ]
    result_cursor.close.assert_called_once()
    cursor.close.assert_called_once()


@pytest.mark.parametrize(
    ("function", "procedure"),
    [
        (get_internal_audit_message_groups, "OBTER_GRUPOS_DESTINATARIOS"),
        (get_internal_audit_message_users, "OBTER_USUARIOS_DESTINATARIOS"),
    ],
)
def test_recipient_catalog_rejects_user_without_audit_group_access(function, procedure):
    cursor = Mock()
    cursor.callproc.side_effect = oracledb.DatabaseError("ORA-20010: sem acesso")
    connection = Mock()
    connection.cursor.return_value = cursor

    with pytest.raises(InternalAuditMessageAccessError, match="grupo ativo"):
        function(connection, 9885, "outsider")

    cursor.callproc.assert_called_once()
    assert cursor.callproc.call_args.args[0].endswith(procedure)
    connection.commit.assert_not_called()
    cursor.close.assert_called_once()
