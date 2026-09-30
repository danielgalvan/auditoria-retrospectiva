"""Integração Oracle das mensagens de auditoria."""

import json
import os

import oracledb

from app.database.connection import get_connection
from tests.oracle_helpers import _number

def test_operator_message_delete_handles_dependent_transmissions():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        sequence = cursor.var(oracledb.NUMBER)
        payload = json.dumps(
            {
                "account_number": _number("ORACLE_TEST_ACCOUNT"),
                "message": "teste de integração",
            }
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.CRIAR",
            [
                payload,
                os.getenv("ORACLE_TEST_USER", "t3590"),
                _number("ORACLE_TEST_ESTABLISHMENT"),
                sequence,
            ],
        )
        assert sequence.getvalue() is not None
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.EXCLUIR",
            [sequence.getvalue()],
        )
        connection.rollback()
        cursor.close()
    finally:
        connection.close()

def test_internal_messages_package_create_replace_cancel_delete_is_rollback_safe():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        sequence = cursor.var(oracledb.NUMBER)
        audit = _number("ORACLE_TEST_AUDIT")
        user = os.getenv("ORACLE_TEST_USER", "t3590")
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CRIAR",
            [audit, "teste integração", user, sequence],
        )
        assert sequence.getvalue() is not None
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.EXCLUIR",
            [audit, sequence.getvalue(), user],
        )

        original_sequence = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CRIAR",
            [audit, "teste integração liberada", user, original_sequence],
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.LIBERAR",
            [audit, original_sequence.getvalue(), user],
        )
        replacement_sequence = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.SUBSTITUIR",
            [
                audit,
                original_sequence.getvalue(),
                "teste integração corrigida",
                user,
                replacement_sequence,
            ],
        )

        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER",
            [audit, user, result],
        )
        source = result.getvalue()
        assert source.description
        rows = source.fetchall()
        original = next(row for row in rows if row[0] == original_sequence.getvalue())
        replacement = next(
            row for row in rows if row[0] == replacement_sequence.getvalue()
        )
        assert original[1] == replacement_sequence.getvalue()
        assert original[3] == "T"
        assert replacement[3] == "N"
        source.close()

        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.LIBERAR",
            [audit, replacement_sequence.getvalue(), user],
        )
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER",
            [audit, user, result],
        )
        source = result.getvalue()
        rows = source.fetchall()
        replacement = next(row for row in rows if row[0] == replacement_sequence.getvalue())
        assert replacement[3] == "S"
        source.close()

        source_sequence = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CRIAR",
            [audit, "teste integração para reverter", user, source_sequence],
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.LIBERAR",
            [audit, source_sequence.getvalue(), user],
        )
        draft_sequence = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.SUBSTITUIR",
            [
                audit,
                source_sequence.getvalue(),
                "rascunho a excluir",
                user,
                draft_sequence,
            ],
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.EXCLUIR",
            [audit, draft_sequence.getvalue(), user],
        )
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER",
            [audit, user, result],
        )
        source = result.getvalue()
        rows = source.fetchall()
        restored_source = next(
            row for row in rows if row[0] == source_sequence.getvalue()
        )
        assert restored_source[1] is None
        assert restored_source[3] == "S"
        source.close()

        cancelled_sequence = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CRIAR",
            [audit, "teste integração cancelada", user, cancelled_sequence],
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.LIBERAR",
            [audit, cancelled_sequence.getvalue(), user],
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CANCELAR",
            [audit, cancelled_sequence.getvalue(), user],
        )
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER",
            [audit, user, result],
        )
        source = result.getvalue()
        rows = source.fetchall()
        cancelled = next(row for row in rows if row[0] == cancelled_sequence.getvalue())
        assert cancelled[3] == "C"
        source.close()

        other_user_result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER",
            [audit, f"{user}_viewer", other_user_result],
        )
        other_user_cursor = other_user_result.getvalue()
        other_user_rows = other_user_cursor.fetchall()
        other_user_sequences = {row[0] for row in other_user_rows}
        assert all(row[3] == "S" for row in other_user_rows)
        assert original_sequence.getvalue() not in other_user_sequences
        assert cancelled_sequence.getvalue() not in other_user_sequences
        assert replacement_sequence.getvalue() in other_user_sequences
        assert source_sequence.getvalue() in other_user_sequences
        other_user_cursor.close()

        connection.rollback()
        cursor.close()
    finally:
        connection.close()
