"""Integração Oracle das mensagens de auditoria."""

import json
import os

import oracledb
import pytest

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
        assert replacement_sequence.getvalue() not in other_user_sequences
        other_user_cursor.close()

        connection.rollback()
        cursor.close()
    finally:
        connection.close()


def test_internal_message_recipients_are_unique_and_read_confirmation_is_individual():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        analysis_sequence = _number("ORACLE_TEST_AUDIT")
        user = os.getenv("ORACLE_TEST_USER", "t3590")
        cursor.execute(
            """
            SELECT DISTINCT UPPER(TRIM(membro.nm_usuario_exec))
              FROM pls_auditoria_conta_grupo vinculo
              JOIN pls_grupo_auditor grupo
                ON grupo.nr_sequencia = vinculo.nr_seq_grupo
              JOIN pls_classif_grupo_auditor classificacao_core
                ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
               AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
               AND classificacao_core.ie_situacao = 'A'
              JOIN interface_classificacao_grupo_auditor classificacao
                ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
               AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
               AND classificacao.ie_situacao = 'A'
              JOIN pls_membro_grupo_aud membro
                ON membro.nr_seq_grupo = grupo.nr_sequencia
             WHERE vinculo.nr_seq_analise = :analysis_sequence
               AND grupo.nr_seq_classificacao = 10
               AND grupo.ie_situacao = 'A'
               AND membro.ie_situacao = 'A'
               AND membro.nm_usuario_exec IS NOT NULL
               AND NVL(membro.ie_auditor_ptu, 'N') <> 'S'
            """,
            analysis_sequence=analysis_sequence,
        )
        active_non_ptu_members = {row[0] for row in cursor.fetchall()}
        sequence = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CRIAR",
            [analysis_sequence, "teste de confirmação individual", user, sequence],
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.LIBERAR",
            [analysis_sequence, sequence.getvalue(), user],
        )

        recipients_result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER_DESTINATARIOS",
            [analysis_sequence, sequence.getvalue(), user, recipients_result],
        )
        recipients_cursor = recipients_result.getvalue()
        recipients = recipients_cursor.fetchall()
        recipients_cursor.close()

        recipient_usernames = [row[0] for row in recipients]
        assert recipient_usernames
        assert len(recipient_usernames) == len({name.upper() for name in recipient_usernames})
        if active_non_ptu_members:
            assert active_non_ptu_members <= set(recipient_usernames)
        assert all(row[2] is None for row in recipients)

        reader = recipient_usernames[0]
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CONFIRMAR_LEITURA",
            [analysis_sequence, sequence.getvalue(), reader],
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CONFIRMAR_LEITURA",
            [analysis_sequence, sequence.getvalue(), reader],
        )

        recipient_message_result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER",
            [analysis_sequence, reader, recipient_message_result],
        )
        recipient_message_cursor = recipient_message_result.getvalue()
        recipient_messages = recipient_message_cursor.fetchall()
        recipient_message_cursor.close()
        message = next(row for row in recipient_messages if row[0] == sequence.getvalue())
        assert message[8] == "S"
        assert message[9] is not None

        unauthorized_message = cursor.var(oracledb.CURSOR)
        outsider = f"{user}_sem_acesso"
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER",
            [analysis_sequence, outsider, unauthorized_message],
        )
        outsider_cursor = unauthorized_message.getvalue()
        outsider_sequences = {row[0] for row in outsider_cursor.fetchall()}
        outsider_cursor.close()
        assert sequence.getvalue() not in outsider_sequences

        with pytest.raises(oracledb.DatabaseError, match="ORA-20007"):
            cursor.callproc(
                "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CONFIRMAR_LEITURA",
                [analysis_sequence, sequence.getvalue(), outsider],
            )

        connection.rollback()
        cursor.close()
    finally:
        connection.close()
