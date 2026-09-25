from datetime import datetime
from unittest.mock import Mock

import oracledb
import pytest

from app.services.internal_audit_messages_data import (
    cancel_internal_audit_message,
    create_internal_audit_message,
    delete_internal_audit_message,
    get_internal_audit_messages,
    release_internal_audit_message,
    replace_internal_audit_message,
    update_internal_audit_message,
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


def test_get_internal_messages_maps_draft_permissions_and_optional_values():
    rows = [
        (21, None, "Rascunho", "N", None, "t3590", "criado em texto", None),
        (
            22,
            None,
            None,
            "N",
            "Outro auditor",
            "outro",
            "criado em texto",
            "alterado em texto",
        ),
        (23, None, None, "N", None, None, None, None),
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
            "superseded": False,
            "author": "t3590",
            "createdAt": "criado em texto",
            "updatedAt": None,
            "canEdit": True,
            "canRelease": True,
            "canDelete": True,
            "canCancel": False,
        },
        {
            "sequence": 22,
            "replacementSequence": None,
            "message": "",
            "released": False,
            "cancelled": False,
            "superseded": False,
            "author": "Outro auditor",
            "createdAt": "criado em texto",
            "updatedAt": "alterado em texto",
            "canEdit": False,
            "canRelease": False,
            "canDelete": False,
            "canCancel": False,
        },
        {
            "sequence": 23,
            "replacementSequence": None,
            "message": "",
            "released": False,
            "cancelled": False,
            "superseded": False,
            "author": "",
            "createdAt": None,
            "updatedAt": None,
            "canEdit": False,
            "canRelease": False,
            "canDelete": False,
            "canCancel": False,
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
            [9885, 81, "t3590"],
        ),
        (
            delete_internal_audit_message,
            (9885, 81, "t3590"),
            "EXCLUIR",
            [9885, 81, "t3590"],
        ),
    ],
)
def test_update_release_and_delete_call_the_expected_package(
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
        (
            delete_internal_audit_message,
            (9885, 81, "t3590"),
            "ORA-20003",
            "Somente o autor pode excluir mensagens em rascunho.",
            False,
        ),
        (
            delete_internal_audit_message,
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
