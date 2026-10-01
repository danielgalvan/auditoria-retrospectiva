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

def test_internal_messages_package_create_replace_cancel_is_rollback_safe():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        analysis_sequence = _number("ORACLE_TEST_AUDIT")
        user = os.getenv("ORACLE_TEST_USER", "t3590")
        original_sequence = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CRIAR",
            [analysis_sequence, "teste integração liberada", user, original_sequence],
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.LIBERAR",
            [analysis_sequence, original_sequence.getvalue(), user],
        )
        replacement_sequence = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.SUBSTITUIR",
            [
                analysis_sequence,
                original_sequence.getvalue(),
                "teste integração corrigida",
                user,
                replacement_sequence,
            ],
        )

        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER",
            [analysis_sequence, user, result],
        )
        source = result.getvalue()
        assert source.description
        rows = source.fetchall()
        original = next(row for row in rows if row[0] == original_sequence.getvalue())
        replacement = next(
            row for row in rows if row[0] == replacement_sequence.getvalue()
        )
        assert original[1] == replacement_sequence.getvalue()
        assert original[3] == "C"
        assert replacement[3] == "N"
        source.close()

        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.LIBERAR",
            [analysis_sequence, replacement_sequence.getvalue(), user],
        )
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER",
            [analysis_sequence, user, result],
        )
        source = result.getvalue()
        rows = source.fetchall()
        replacement = next(row for row in rows if row[0] == replacement_sequence.getvalue())
        assert replacement[3] == "S"
        source.close()

        cancelled_sequence = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CRIAR",
            [analysis_sequence, "teste integração cancelada", user, cancelled_sequence],
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.LIBERAR",
            [analysis_sequence, cancelled_sequence.getvalue(), user],
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CANCELAR",
            [analysis_sequence, cancelled_sequence.getvalue(), user],
        )
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER",
            [analysis_sequence, user, result],
        )
        source = result.getvalue()
        rows = source.fetchall()
        cancelled = next(row for row in rows if row[0] == cancelled_sequence.getvalue())
        assert cancelled[3] == "C"
        source.close()

        other_user_result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER",
            [analysis_sequence, f"{user}_viewer", other_user_result],
        )
        other_user_cursor = other_user_result.getvalue()
        other_user_rows = other_user_cursor.fetchall()
        other_user_sequences = {row[0] for row in other_user_rows}
        assert all(row[3] == "S" for row in other_user_rows)
        assert original_sequence.getvalue() not in other_user_sequences
        assert cancelled_sequence.getvalue() not in other_user_sequences
        assert replacement_sequence.getvalue() in other_user_sequences
        other_user_cursor.close()

        connection.rollback()
        cursor.close()
    finally:
        connection.close()
