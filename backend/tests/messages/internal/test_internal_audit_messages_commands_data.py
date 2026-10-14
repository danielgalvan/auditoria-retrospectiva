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
