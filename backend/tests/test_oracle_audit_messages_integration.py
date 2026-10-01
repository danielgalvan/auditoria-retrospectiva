"""Integração Oracle das mensagens de auditoria."""

import json
import os

import oracledb
import pytest

from app.database.connection import get_connection
from tests.oracle_helpers import _number


def _get_audit_routing_state(cursor, analysis_sequence):
    cursor.execute(
        """
        SELECT COALESCE(
                   (SELECT atual.nr_seq_grupo_auditor
                      FROM (
                            SELECT temp.nr_seq_grupo_auditor,
                                   ROW_NUMBER() OVER (ORDER BY temp.nr_id_transacao DESC) rn
                              FROM pls_analise_conta_temp temp
                             WHERE temp.nr_sequencia = :analysis_sequence
                           ) atual
                     WHERE atual.rn = 1),
                   analise.nr_seq_grupo_auditor
               ) nr_seq_grupo_atual,
               (SELECT COUNT(*)
                  FROM pls_auditoria_conta_grupo vinculo
                 WHERE vinculo.nr_seq_analise = analise.nr_sequencia) qt_vinculos
          FROM pls_analise_conta analise
         WHERE analise.nr_sequencia = :analysis_sequence
        """,
        analysis_sequence=analysis_sequence,
    )
    return cursor.fetchone()


def _get_internal_message_pending_count(cursor, analysis_sequence, username):
    quantity = cursor.var(oracledb.NUMBER)
    cursor.callproc(
        "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER_PENDENCIAS",
        [analysis_sequence, username, quantity],
    )
    return int(quantity.getvalue() or 0)


def _get_internal_message(cursor, analysis_sequence, username, sequence):
    result = cursor.var(oracledb.CURSOR)
    cursor.callproc(
        "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER",
        [analysis_sequence, username, result],
    )
    source = result.getvalue()
    message = next((row for row in source.fetchall() if row[0] == sequence), None)
    source.close()
    return message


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
        routing_state_before = _get_audit_routing_state(cursor, analysis_sequence)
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
        replacement = next(
            row for row in rows if row[0] == replacement_sequence.getvalue()
        )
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

        assert (
            _get_audit_routing_state(cursor, analysis_sequence) == routing_state_before
        )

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
               AND grupo.ie_situacao = 'A'
               AND membro.ie_situacao = 'A'
               AND TRIM(membro.nm_usuario_exec) IS NOT NULL
            """,
            analysis_sequence=analysis_sequence,
        )
        active_eligible_members = {row[0] for row in cursor.fetchall()}
        active_eligible_members.discard(user.strip().upper())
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
        assert len(recipient_usernames) == len(
            {name.upper() for name in recipient_usernames}
        )
        assert active_eligible_members == set(recipient_usernames)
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
        message = next(
            row for row in recipient_messages if row[0] == sequence.getvalue()
        )
        assert message[8] == "S"
        assert message[9] is not None

        read_status_result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER_DESTINATARIOS",
            [analysis_sequence, sequence.getvalue(), user, read_status_result],
        )
        read_status_cursor = read_status_result.getvalue()
        read_statuses = {
            row[0].upper(): row[2] for row in read_status_cursor.fetchall()
        }
        read_status_cursor.close()
        assert read_statuses[reader.upper()] is not None
        assert all(
            read_at is None
            for username, read_at in read_statuses.items()
            if username != reader.upper()
        )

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


def test_internal_message_pending_count_decreases_on_read_and_ignores_cancelled_messages():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        analysis_sequence = _number("ORACLE_TEST_AUDIT")
        author = os.getenv("ORACLE_TEST_USER", "t3590")

        eligible_users_result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER_USUARIOS_DESTINATARIOS",
            [analysis_sequence, author, eligible_users_result],
        )
        eligible_users_cursor = eligible_users_result.getvalue()
        eligible_users = eligible_users_cursor.fetchall()
        eligible_users_cursor.close()
        assert eligible_users, "A análise de integração precisa ter usuários elegíveis."

        recipient = eligible_users[0][0]
        recipient_for_query = recipient.lower()
        baseline = _get_internal_message_pending_count(
            cursor, analysis_sequence, recipient_for_query
        )

        read_sequence = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CRIAR",
            [analysis_sequence, "teste de pendência confirmada", author, read_sequence],
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.LIBERAR",
            [analysis_sequence, read_sequence.getvalue(), author, None, recipient],
        )
        assert (
            _get_internal_message_pending_count(
                cursor, analysis_sequence, recipient_for_query
            )
            == baseline + 1
        )

        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CONFIRMAR_LEITURA",
            [analysis_sequence, read_sequence.getvalue(), recipient],
        )
        assert (
            _get_internal_message_pending_count(
                cursor, analysis_sequence, recipient_for_query
            )
            == baseline
        )

        cancelled_sequence = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CRIAR",
            [
                analysis_sequence,
                "teste de pendência cancelada",
                author,
                cancelled_sequence,
            ],
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.LIBERAR",
            [analysis_sequence, cancelled_sequence.getvalue(), author, None, recipient],
        )
        assert (
            _get_internal_message_pending_count(
                cursor, analysis_sequence, recipient_for_query
            )
            == baseline + 1
        )

        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CANCELAR",
            [analysis_sequence, cancelled_sequence.getvalue(), author],
        )
        assert (
            _get_internal_message_pending_count(
                cursor, analysis_sequence, recipient_for_query
            )
            == baseline
        )

        connection.rollback()
        cursor.close()
    finally:
        connection.rollback()
        connection.close()


def test_internal_message_read_and_pending_count_are_scoped_to_analysis():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        analysis_sequence = _number("ORACLE_TEST_AUDIT")
        other_analysis = analysis_sequence + 1
        author = os.getenv("ORACLE_TEST_USER", "t3590")

        users_result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER_USUARIOS_DESTINATARIOS",
            [analysis_sequence, author, users_result],
        )
        users_cursor = users_result.getvalue()
        users = users_cursor.fetchall()
        users_cursor.close()
        assert users, "A análise de integração precisa ter usuários elegíveis."
        recipient = users[0][0]

        pending_in_scope = _get_internal_message_pending_count(
            cursor, analysis_sequence, recipient
        )
        pending_outside_scope = _get_internal_message_pending_count(
            cursor, other_analysis, recipient
        )
        sequence = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CRIAR",
            [analysis_sequence, "teste de isolamento por análise", author, sequence],
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.LIBERAR",
            [analysis_sequence, sequence.getvalue(), author, None, recipient],
        )

        assert (
            _get_internal_message_pending_count(cursor, analysis_sequence, recipient)
            == pending_in_scope + 1
        )
        assert (
            _get_internal_message_pending_count(cursor, other_analysis, recipient)
            == pending_outside_scope
        )
        assert (
            _get_internal_message(
                cursor, other_analysis, recipient, sequence.getvalue()
            )
            is None
        )

        with pytest.raises(oracledb.DatabaseError, match="ORA-20007"):
            cursor.callproc(
                "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CONFIRMAR_LEITURA",
                [other_analysis, sequence.getvalue(), recipient],
            )

        assert (
            _get_internal_message_pending_count(cursor, analysis_sequence, recipient)
            == pending_in_scope + 1
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CONFIRMAR_LEITURA",
            [analysis_sequence, sequence.getvalue(), recipient],
        )
        assert (
            _get_internal_message_pending_count(cursor, analysis_sequence, recipient)
            == pending_in_scope
        )

        connection.rollback()
        cursor.close()
    finally:
        connection.rollback()
        connection.close()


def test_cancelled_message_remains_only_in_read_recipient_history():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        analysis_sequence = _number("ORACLE_TEST_AUDIT")
        author = os.getenv("ORACLE_TEST_USER", "t3590")

        users_result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER_USUARIOS_DESTINATARIOS",
            [analysis_sequence, author, users_result],
        )
        users_cursor = users_result.getvalue()
        users = users_cursor.fetchall()
        users_cursor.close()
        if len(users) < 2:
            pytest.skip("A análise precisa ter dois destinatários elegíveis.")
        reader, unread_recipient = users[0][0], users[1][0]
        unread_baseline = _get_internal_message_pending_count(
            cursor, analysis_sequence, unread_recipient
        )

        sequence = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CRIAR",
            [
                analysis_sequence,
                "teste de histórico após cancelamento",
                author,
                sequence,
            ],
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.LIBERAR",
            [analysis_sequence, sequence.getvalue(), author],
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CONFIRMAR_LEITURA",
            [analysis_sequence, sequence.getvalue(), reader],
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CANCELAR",
            [analysis_sequence, sequence.getvalue(), author],
        )

        read_message = _get_internal_message(
            cursor, analysis_sequence, reader, sequence.getvalue()
        )
        assert read_message is not None
        assert read_message[3] == "C"
        assert read_message[8] == "S"
        assert read_message[9] is not None

        assert (
            _get_internal_message(
                cursor, analysis_sequence, unread_recipient, sequence.getvalue()
            )
            is None
        )
        assert (
            _get_internal_message_pending_count(
                cursor, analysis_sequence, unread_recipient
            )
            == unread_baseline
        )

        connection.rollback()
        cursor.close()
    finally:
        connection.rollback()
        connection.close()


def test_internal_message_recipient_groups_are_active_configured_and_unique():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        analysis_sequence = _number("ORACLE_TEST_AUDIT")
        user = os.getenv("ORACLE_TEST_USER", "t3590")
        cursor.execute(
            """
            SELECT DISTINCT grupo.nr_sequencia, grupo.nm_grupo_auditor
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
             WHERE vinculo.nr_seq_analise = :analysis_sequence
               AND grupo.ie_situacao = 'A'
             ORDER BY grupo.nm_grupo_auditor, grupo.nr_sequencia
            """,
            analysis_sequence=analysis_sequence,
        )
        expected = cursor.fetchall()

        groups_result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER_GRUPOS_DESTINATARIOS",
            [analysis_sequence, user, groups_result],
        )
        groups_cursor = groups_result.getvalue()
        groups = groups_cursor.fetchall()
        groups_cursor.close()

        assert groups == expected
        assert len([row[0] for row in groups]) == len({row[0] for row in groups})
        connection.rollback()
        cursor.close()
    finally:
        connection.close()


def test_internal_message_release_snapshots_only_selected_group_members():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        analysis_sequence = _number("ORACLE_TEST_AUDIT")
        user = os.getenv("ORACLE_TEST_USER", "t3590")

        groups_result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER_GRUPOS_DESTINATARIOS",
            [analysis_sequence, user, groups_result],
        )
        groups_cursor = groups_result.getvalue()
        groups = groups_cursor.fetchall()
        groups_cursor.close()

        selected_group = None
        expected_recipients = set()
        for group_id, _group_name in groups:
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
                   AND grupo.nr_sequencia = :group_sequence
                   AND grupo.ie_situacao = 'A'
                   AND membro.ie_situacao = 'A'
                   AND TRIM(membro.nm_usuario_exec) IS NOT NULL
                """,
                analysis_sequence=analysis_sequence,
                group_sequence=group_id,
            )
            eligible_users = {row[0] for row in cursor.fetchall()}
            eligible_users.discard(user.strip().upper())
            if eligible_users:
                selected_group = group_id
                expected_recipients = eligible_users
                break

        assert (
            selected_group is not None
        ), "A análise de integração precisa ter grupo elegível."
        sequence = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CRIAR",
            [analysis_sequence, "teste de destinatários de um grupo", user, sequence],
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.LIBERAR",
            [analysis_sequence, sequence.getvalue(), user, selected_group],
        )

        snapshot_username = sorted(expected_recipients)[0]
        cursor.execute(
            """
            UPDATE pls_membro_grupo_aud
               SET ie_situacao = 'I'
             WHERE nr_seq_grupo = :group_sequence
               AND UPPER(TRIM(nm_usuario_exec)) = UPPER(:username)
               AND ie_situacao = 'A'
            """,
            group_sequence=selected_group,
            username=snapshot_username,
        )
        assert cursor.rowcount > 0

        recipients_result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER_DESTINATARIOS",
            [analysis_sequence, sequence.getvalue(), user, recipients_result],
        )
        recipients_cursor = recipients_result.getvalue()
        recipient_usernames = [row[0] for row in recipients_cursor.fetchall()]
        recipients_cursor.close()

        assert recipient_usernames
        assert len(recipient_usernames) == len(
            {name.upper() for name in recipient_usernames}
        )
        assert set(recipient_usernames) == expected_recipients

        reader_result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER",
            [analysis_sequence, snapshot_username, reader_result],
        )
        reader_cursor = reader_result.getvalue()
        reader_messages = reader_cursor.fetchall()
        reader_cursor.close()
        snapshot_message = next(
            row for row in reader_messages if row[0] == sequence.getvalue()
        )
        assert snapshot_message[8] == "S"

        connection.rollback()
        cursor.close()
    finally:
        connection.rollback()
        connection.close()


def test_internal_message_recipient_users_are_unique_and_selected_user_receives_message():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        analysis_sequence = _number("ORACLE_TEST_AUDIT")
        user = os.getenv("ORACLE_TEST_USER", "t3590")

        users_result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER_USUARIOS_DESTINATARIOS",
            [analysis_sequence, user, users_result],
        )
        users_cursor = users_result.getvalue()
        users = users_cursor.fetchall()
        users_cursor.close()
        eligible_usernames = [row[0] for row in users]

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
               AND grupo.ie_situacao = 'A'
               AND membro.ie_situacao = 'A'
               AND TRIM(membro.nm_usuario_exec) IS NOT NULL
            """,
            analysis_sequence=analysis_sequence,
        )
        expected_usernames = {row[0] for row in cursor.fetchall()}
        expected_usernames.discard(user.strip().upper())
        assert eligible_usernames
        assert len(eligible_usernames) == len(
            {name.upper() for name in eligible_usernames}
        )
        assert set(eligible_usernames) == expected_usernames

        selected_username = eligible_usernames[0]
        sequence = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CRIAR",
            [analysis_sequence, "teste de destinatário individual", user, sequence],
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.LIBERAR",
            [analysis_sequence, sequence.getvalue(), user, None, selected_username],
        )

        recipients_result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER_DESTINATARIOS",
            [analysis_sequence, sequence.getvalue(), user, recipients_result],
        )
        recipients_cursor = recipients_result.getvalue()
        recipients = recipients_cursor.fetchall()
        recipients_cursor.close()

        assert [row[0] for row in recipients] == [selected_username]
        connection.rollback()
        cursor.close()
    finally:
        connection.close()


def test_internal_message_author_is_not_own_recipient_or_pending():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        analysis_sequence = _number("ORACLE_TEST_AUDIT")
        author = os.getenv("ORACLE_TEST_USER", "t3590")

        cursor.execute(
            """
            SELECT COUNT(DISTINCT UPPER(TRIM(membro.nm_usuario_exec)))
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
               AND grupo.ie_situacao = 'A'
               AND membro.ie_situacao = 'A'
               AND UPPER(TRIM(membro.nm_usuario_exec)) = UPPER(TRIM(:author))
            """,
            analysis_sequence=analysis_sequence,
            author=author,
        )
        if cursor.fetchone()[0] == 0:
            pytest.skip("O usuário de integração não é membro elegível da análise.")

        other_users_result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER_USUARIOS_DESTINATARIOS",
            [analysis_sequence, author, other_users_result],
        )
        other_users_cursor = other_users_result.getvalue()
        other_users = other_users_cursor.fetchall()
        other_users_cursor.close()
        if not other_users:
            pytest.skip("A análise precisa ter outro destinatário elegível.")

        pending_before = _get_internal_message_pending_count(
            cursor, analysis_sequence, author
        )
        sequence = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CRIAR",
            [analysis_sequence, "teste: autor não é destinatário", author, sequence],
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.LIBERAR",
            [analysis_sequence, sequence.getvalue(), author],
        )

        recipients_result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER_DESTINATARIOS",
            [analysis_sequence, sequence.getvalue(), author, recipients_result],
        )
        recipients_cursor = recipients_result.getvalue()
        recipient_usernames = {
            row[0].strip().upper() for row in recipients_cursor.fetchall()
        }
        recipients_cursor.close()
        assert recipient_usernames
        assert author.strip().upper() not in recipient_usernames

        reader = sorted(recipient_usernames)[0]
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CONFIRMAR_LEITURA",
            [analysis_sequence, sequence.getvalue(), reader],
        )
        own_messages_result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER",
            [analysis_sequence, author, own_messages_result],
        )
        own_messages_cursor = own_messages_result.getvalue()
        own_message = next(
            row
            for row in own_messages_cursor.fetchall()
            if row[0] == sequence.getvalue()
        )
        own_messages_cursor.close()
        assert own_message[8] == "N"
        assert own_message[10] == len(recipient_usernames)
        assert own_message[11] == 1

        recipient_message = _get_internal_message(
            cursor, analysis_sequence, reader, sequence.getvalue()
        )
        assert recipient_message[8] == "S"
        assert recipient_message[10] is None
        assert recipient_message[11] is None
        assert (
            _get_internal_message_pending_count(cursor, analysis_sequence, author)
            == pending_before
        )

        with pytest.raises(oracledb.DatabaseError, match="ORA-20007"):
            cursor.callproc(
                "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CONFIRMAR_LEITURA",
                [analysis_sequence, sequence.getvalue(), author],
            )

        connection.rollback()
        cursor.close()
    finally:
        connection.rollback()
        connection.close()


def test_internal_message_recipient_operations_require_active_audit_group_membership():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        analysis_sequence = _number("ORACLE_TEST_AUDIT")
        outsider = f"Z{analysis_sequence}"

        while True:
            cursor.execute(
                """
                SELECT COUNT(*)
                  FROM pls_auditoria_conta_grupo vinculo
                  JOIN pls_grupo_auditor grupo
                    ON grupo.nr_sequencia = vinculo.nr_seq_grupo
                  JOIN pls_membro_grupo_aud membro
                    ON membro.nr_seq_grupo = grupo.nr_sequencia
                 WHERE vinculo.nr_seq_analise = :analysis_sequence
                   AND grupo.ie_situacao = 'A'
                   AND membro.ie_situacao = 'A'
                   AND TRIM(membro.nm_usuario_exec) IS NOT NULL
                   AND UPPER(TRIM(membro.nm_usuario_exec)) = UPPER(:username)
                """,
                analysis_sequence=analysis_sequence,
                username=outsider,
            )
            if cursor.fetchone()[0] == 0:
                break
            outsider = f"{outsider}_X"

        for procedure in (
            "OBTER_GRUPOS_DESTINATARIOS",
            "OBTER_USUARIOS_DESTINATARIOS",
        ):
            result = cursor.var(oracledb.CURSOR)
            with pytest.raises(oracledb.DatabaseError, match="ORA-20010"):
                cursor.callproc(
                    f"INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.{procedure}",
                    [analysis_sequence, outsider, result],
                )

        sequence = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CRIAR",
            [analysis_sequence, "teste de bloqueio de acesso", outsider, sequence],
        )
        with pytest.raises(oracledb.DatabaseError, match="ORA-20010"):
            cursor.callproc(
                "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.LIBERAR",
                [analysis_sequence, sequence.getvalue(), outsider],
            )

        connection.rollback()
        cursor.close()
    finally:
        connection.close()
