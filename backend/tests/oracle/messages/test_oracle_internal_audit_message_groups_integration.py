"""Integração Oracle dos destinatários e leitura por grupo."""

import os

import oracledb
import pytest

from app.database.connection import get_connection
from tests.internal_audit_message_oracle_support import (
    _get_internal_message,
    _get_internal_message_pending_count,
)
from tests.oracle_helpers import _number


def test_internal_message_all_uses_independent_group_deliveries_and_shared_reads():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        analysis_sequence = _number("ORACLE_TEST_AUDIT")
        user = os.getenv("ORACLE_TEST_USER", "t3590")
        cursor.execute(
            """
            SELECT DISTINCT grupo.nr_sequencia,
                            UPPER(TRIM(membro.nm_usuario_exec))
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
               AND UPPER(TRIM(membro.nm_usuario_exec)) <> UPPER(TRIM(:author))
             ORDER BY grupo.nr_sequencia,
                      UPPER(TRIM(membro.nm_usuario_exec))
            """,
            analysis_sequence=analysis_sequence,
            author=user,
        )
        expected_memberships = {
            (int(row[0]), row[1]) for row in cursor.fetchall()
        }
        assert expected_memberships, "A análise de integração precisa ter grupos elegíveis."
        candidate_users = {username for _, username in expected_memberships}
        baseline_by_user = {
            username: _get_internal_message_pending_count(
                cursor, analysis_sequence, username
            )
            for username in candidate_users
        }

        sequence = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CRIAR",
            [analysis_sequence, "teste de leitura compartilhada por grupo", user, sequence],
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.LIBERAR",
            [analysis_sequence, sequence.getvalue(), user],
        )

        cursor.execute(
            """
            SELECT nr_seq_grupo
              FROM interface_mensagem_interna_grupo_dest_aud
             WHERE nr_seq_mensagem = :sequence
            """,
            sequence=sequence.getvalue(),
        )
        group_ids = {int(row[0]) for row in cursor.fetchall()}
        assert group_ids == {group_id for group_id, _ in expected_memberships}

        cursor.execute(
            """
            SELECT nr_seq_grupo, UPPER(TRIM(nm_usuario_destino))
              FROM interface_mensagem_interna_grupo_membro_aud
             WHERE nr_seq_mensagem = :sequence
            """,
            sequence=sequence.getvalue(),
        )
        saved_memberships = {
            (int(row[0]), row[1]) for row in cursor.fetchall()
        }
        assert saved_memberships == expected_memberships

        groups_by_user = {}
        for group_id, username in saved_memberships:
            groups_by_user.setdefault(username, set()).add(group_id)
        reader = max(groups_by_user, key=lambda name: len(groups_by_user[name]))
        reader_groups = groups_by_user[reader]
        baseline_pending = baseline_by_user[reader]
        assert (
            _get_internal_message_pending_count(cursor, analysis_sequence, reader)
            == baseline_pending + 1
        )

        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CONFIRMAR_LEITURA",
            [analysis_sequence, sequence.getvalue(), reader],
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CONFIRMAR_LEITURA",
            [analysis_sequence, sequence.getvalue(), reader],
        )

        cursor.execute(
            """
            SELECT nr_seq_grupo, nm_usuario_leitura, dt_confirmacao_leitura
              FROM interface_mensagem_interna_grupo_dest_aud
             WHERE nr_seq_mensagem = :sequence
            """,
            sequence=sequence.getvalue(),
        )
        group_read_status = {
            int(row[0]): (row[1], row[2]) for row in cursor.fetchall()
        }
        assert {
            group_id for group_id, (_, read_at) in group_read_status.items() if read_at
        } == reader_groups
        assert all(
            username == reader
            for group_id, (username, read_at) in group_read_status.items()
            if group_id in reader_groups and read_at
        )
        assert all(
            read_at is None
            for group_id, (_, read_at) in group_read_status.items()
            if group_id not in reader_groups
        )

        recipients_result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER_DESTINATARIOS",
            [analysis_sequence, sequence.getvalue(), user, recipients_result],
        )
        recipients_cursor = recipients_result.getvalue()
        recipients = recipients_cursor.fetchall()
        recipients_cursor.close()
        assert {row[0] for row in recipients} == {"GROUP"}
        assert {int(row[1]) for row in recipients} == group_ids
        assert all(
            row[4] is not None and row[5]
            for row in recipients
            if int(row[1]) in reader_groups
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
        assert int(message[13]) == len(reader_groups)
        assert int(message[14]) == len(reader_groups)
        assert _get_internal_message_pending_count(cursor, analysis_sequence, reader) == baseline_pending

        author_message = _get_internal_message(
            cursor, analysis_sequence, user, sequence.getvalue()
        )
        assert int(author_message[10]) == len(group_ids)
        assert int(author_message[11]) == len(reader_groups)
        assert author_message[12] == "GROUP"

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


def test_internal_message_read_confirms_every_group_for_overlapping_member():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        analysis_sequence = _number("ORACLE_TEST_AUDIT")
        author = os.getenv("ORACLE_TEST_USER", "t3590")
        sequence = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CRIAR",
            [analysis_sequence, "teste de leitura em grupos sobrepostos", author, sequence],
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.LIBERAR",
            [analysis_sequence, sequence.getvalue(), author],
        )

        cursor.execute(
            """
            SELECT nr_seq_grupo
              FROM interface_mensagem_interna_grupo_dest_aud
             WHERE nr_seq_mensagem = :sequence
             ORDER BY nr_seq_grupo
            """,
            sequence=sequence.getvalue(),
        )
        group_ids = [int(row[0]) for row in cursor.fetchall()]
        assert len(group_ids) > 1, "A análise de integração precisa ter vários grupos."

        cursor.execute(
            """
            SELECT UPPER(TRIM(nm_usuario_destino))
              FROM interface_mensagem_interna_grupo_membro_aud
             WHERE nr_seq_mensagem = :sequence
               AND nr_seq_grupo = :group_id
             ORDER BY UPPER(TRIM(nm_usuario_destino))
            """,
            sequence=sequence.getvalue(),
            group_id=group_ids[0],
        )
        readers = [row[0] for row in cursor.fetchall()]
        assert readers, "O grupo de integração precisa ter leitores elegíveis."
        reader = readers[0]

        # Simula vínculo com vários grupos no snapshot sem alterar o cadastro Tasy.
        for group_id in group_ids[1:]:
            cursor.execute(
                """
                SELECT COUNT(*)
                  FROM interface_mensagem_interna_grupo_membro_aud
                 WHERE nr_seq_mensagem = :sequence
                   AND nr_seq_grupo = :group_id
                   AND UPPER(TRIM(nm_usuario_destino)) = :reader
                """,
                sequence=sequence.getvalue(),
                group_id=group_id,
                reader=reader,
            )
            if cursor.fetchone()[0] == 0:
                cursor.execute(
                    """
                    INSERT INTO interface_mensagem_interna_grupo_membro_aud (
                        nr_seq_mensagem, nr_seq_grupo, nm_usuario_destino
                    ) VALUES (:sequence, :group_id, :reader)
                    """,
                    sequence=sequence.getvalue(),
                    group_id=group_id,
                    reader=reader,
                )

        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CONFIRMAR_LEITURA",
            [analysis_sequence, sequence.getvalue(), reader],
        )

        cursor.execute(
            """
            SELECT nr_seq_grupo, nm_usuario_leitura, dt_confirmacao_leitura
              FROM interface_mensagem_interna_grupo_dest_aud
             WHERE nr_seq_mensagem = :sequence
            """,
            sequence=sequence.getvalue(),
        )
        statuses = {
            int(row[0]): (row[1], row[2]) for row in cursor.fetchall()
        }
        assert set(group_ids).issubset(statuses)
        for group_id in group_ids:
            assert statuses[group_id][0] == reader
            assert statuses[group_id][1] is not None

        message = _get_internal_message(
            cursor, analysis_sequence, reader, sequence.getvalue()
        )
        assert int(message[13]) == len(group_ids)
        assert int(message[14]) == len(group_ids)

        connection.rollback()
        cursor.close()
    finally:
        connection.rollback()
        connection.close()


def test_internal_message_direct_recipient_keeps_individual_read_confirmation():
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
        assert users, "A análise de integração precisa ter usuários elegíveis."
        recipient = users[0][0]

        sequence = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CRIAR",
            [analysis_sequence, "teste de destinatário individual", author, sequence],
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.LIBERAR",
            [analysis_sequence, sequence.getvalue(), author, None, recipient],
        )

        cursor.execute(
            """
            SELECT COUNT(*)
              FROM interface_mensagem_interna_grupo_dest_aud
             WHERE nr_seq_mensagem = :sequence
            """,
            sequence=sequence.getvalue(),
        )
        assert cursor.fetchone()[0] == 0

        recipients_result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER_DESTINATARIOS",
            [analysis_sequence, sequence.getvalue(), author, recipients_result],
        )
        recipients_cursor = recipients_result.getvalue()
        recipients = recipients_cursor.fetchall()
        recipients_cursor.close()
        assert len(recipients) == 1
        assert recipients[0][0] == "USER"
        assert recipients[0][2].upper() == recipient.upper()
        assert recipients[0][4] is None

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

        cursor.execute(
            """
            SELECT UPPER(TRIM(nm_usuario_destino))
              FROM interface_mensagem_interna_grupo_membro_aud
             WHERE nr_seq_mensagem = :message_sequence
               AND nr_seq_grupo = :group_sequence
            """,
            message_sequence=sequence.getvalue(),
            group_sequence=selected_group,
        )
        snapshotted_recipients = {row[0] for row in cursor.fetchall()}
        assert snapshotted_recipients == expected_recipients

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
        recipients = recipients_cursor.fetchall()
        recipients_cursor.close()

        assert len(recipients) == 1
        assert recipients[0][0] == "GROUP"
        assert int(recipients[0][1]) == selected_group
        assert recipients[0][2] is None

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
