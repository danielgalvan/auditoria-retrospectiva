from datetime import datetime
from unittest.mock import Mock

import oracledb
import pytest

from app.services.messages.internal.internal_audit_message_errors import (
    InternalAuditMessageAccessError,
    NoEligibleMessageRecipientsError,
)
from app.services.messages.internal.internal_audit_messages_commands import (
    cancel_internal_audit_message,
    confirm_internal_audit_message_read,
    create_internal_audit_message,
    release_internal_audit_message,
    replace_internal_audit_message,
    update_internal_audit_message,
)
from app.services.messages.internal.internal_audit_messages_queries import (
    get_internal_audit_message_groups,
    get_internal_audit_message_notification_counts,
    get_internal_audit_message_recipients,
    get_internal_audit_messages,
    get_internal_audit_message_users,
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


def test_cancel_internal_message_calls_oracle_with_analysis_sequence_and_user():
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


def test_create_internal_message_calls_oracle_only_with_analysis():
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


@pytest.mark.parametrize(
    ("function", "arguments", "procedure", "parameters"),
    [
        (
            update_internal_audit_message,
            (9885, 81, "Texto alterado", "t3590"),
            "ALTERAR",
            [9885, 81, "Texto alterado", "t3590"],
        ),
        (
            release_internal_audit_message,
            (9885, 81, "t3590"),
            "LIBERAR",
            [9885, 81, "t3590", None, None],
        ),
        (
            release_internal_audit_message,
            (9885, 81, "t3590", 61),
            "LIBERAR",
            [9885, 81, "t3590", 61, None],
        ),
        (
            release_internal_audit_message,
            (9885, 81, "t3590", None, "t2222"),
            "LIBERAR",
            [9885, 81, "t3590", None, "t2222"],
        ),
    ],
)
def test_update_and_release_call_the_expected_package(
    function, arguments, procedure, parameters
):
    cursor = Mock()
    connection = Mock()
    connection.cursor.return_value = cursor

    function(connection, *arguments)

    cursor.callproc.assert_called_once_with(
        f"INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.{procedure}", parameters
    )
    connection.commit.assert_called_once()
    cursor.close.assert_called_once()


@pytest.mark.parametrize(
    ("function", "arguments", "oracle_code", "message", "rolls_back"),
    [
        (
            replace_internal_audit_message,
            (9885, 81, "Texto novo", "t3590"),
            "ORA-20005",
            "Somente o autor pode substituir mensagens liberadas.",
            True,
        ),
        (
            replace_internal_audit_message,
            (9885, 81, "Texto novo", "t3590"),
            "ORA-20099",
            None,
            True,
        ),
        (
            cancel_internal_audit_message,
            (9885, 81, "t3590"),
            "ORA-20004",
            "Somente o autor pode cancelar mensagens liberadas.",
            False,
        ),
        (
            cancel_internal_audit_message,
            (9885, 81, "t3590"),
            "ORA-20099",
            None,
            False,
        ),
    ],
)
def test_message_write_errors_are_mapped_or_reraised_and_cursor_is_closed(
    function, arguments, oracle_code, message, rolls_back
):
    cursor = Mock()
    cursor.callproc.side_effect = oracledb.DatabaseError(f"{oracle_code}: teste")
    connection = Mock()
    connection.cursor.return_value = cursor

    expected_error = ValueError if message else oracledb.DatabaseError
    with pytest.raises(expected_error, match=message or oracle_code):
        function(connection, *arguments)

    if rolls_back:
        connection.rollback.assert_called_once()
    else:
        connection.rollback.assert_not_called()
    connection.commit.assert_not_called()
    cursor.close.assert_called_once()


def test_confirm_message_read_calls_package_and_commits():
    cursor = Mock()
    connection = Mock()
    connection.cursor.return_value = cursor

    confirm_internal_audit_message_read(connection, 9885, 81, "t3590")

    cursor.callproc.assert_called_once_with(
        "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CONFIRMAR_LEITURA",
        [9885, 81, "t3590"],
    )
    connection.commit.assert_called_once()
    cursor.close.assert_called_once()


def test_release_without_eligible_recipients_rolls_back_and_returns_domain_error():
    cursor = Mock()
    cursor.callproc.side_effect = oracledb.DatabaseError("ORA-20006: sem destinatários")
    connection = Mock()
    connection.cursor.return_value = cursor

    with pytest.raises(NoEligibleMessageRecipientsError, match="Não há destinatários"):
        release_internal_audit_message(connection, 9885, 81, "t3590")

    connection.rollback.assert_called_once()
    connection.commit.assert_not_called()
    cursor.close.assert_called_once()


def test_release_without_audit_group_access_rolls_back_and_returns_access_error():
    cursor = Mock()
    cursor.callproc.side_effect = oracledb.DatabaseError("ORA-20010: sem acesso")
    connection = Mock()
    connection.cursor.return_value = cursor

    with pytest.raises(InternalAuditMessageAccessError, match="grupo ativo"):
        release_internal_audit_message(connection, 9885, 81, "t3590")

    connection.rollback.assert_called_once()
    connection.commit.assert_not_called()
    cursor.close.assert_called_once()


def test_release_to_group_without_eligible_users_returns_group_error():
    cursor = Mock()
    cursor.callproc.side_effect = oracledb.DatabaseError("ORA-20006: sem destinatários")
    connection = Mock()
    connection.cursor.return_value = cursor

    with pytest.raises(NoEligibleMessageRecipientsError, match="grupo selecionado"):
        release_internal_audit_message(connection, 9885, 81, "t3590", 61)

    connection.rollback.assert_called_once()
    connection.commit.assert_not_called()
    cursor.close.assert_called_once()


def test_release_to_ineligible_user_returns_user_error():
    cursor = Mock()
    cursor.callproc.side_effect = oracledb.DatabaseError("ORA-20006: sem destinatários")
    connection = Mock()
    connection.cursor.return_value = cursor

    with pytest.raises(NoEligibleMessageRecipientsError, match="usuário selecionado"):
        release_internal_audit_message(connection, 9885, 81, "t3590", None, "t9999")

    connection.rollback.assert_called_once()
    connection.commit.assert_not_called()
    cursor.close.assert_called_once()


def test_confirm_message_read_maps_non_recipient_error_and_rolls_back():
    cursor = Mock()
    cursor.callproc.side_effect = oracledb.DatabaseError("ORA-20007: não destinatário")
    connection = Mock()
    connection.cursor.return_value = cursor

    with pytest.raises(ValueError, match="você não é destinatário"):
        confirm_internal_audit_message_read(connection, 9885, 81, "t3590")

    connection.rollback.assert_called_once()
    connection.commit.assert_not_called()
    cursor.close.assert_called_once()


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
