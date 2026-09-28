"""Testes reais das packages Oracle.

A conexão é selecionada no início da suíte, por prompt, opção CLI ou variável
ORACLE_TEST_CONNECTION. As operações de gravação são revertidas com ROLLBACK.
"""

import json
import os

import oracledb
import pytest

from app.database.connection import get_connection
from app.services.audit_search_executor import execute_audit_search
from app.services.user_connection import get_user_connection

def _number(name: str) -> int:
    value = os.getenv(name)
    if not value:
        pytest.skip(f"{name} não definido")
    return int(value)


def _user_session() -> dict[str, object]:
    """Retorna o contexto mínimo usado pelas conexões da API."""
    return {
        "username": os.getenv("ORACLE_TEST_USER", "t3590"),
        "establishment": _number("ORACLE_TEST_ESTABLISHMENT"),
    }


def test_audit_search_uses_the_initialized_tasy_context():
    """A pesquisa nativa deve rodar com o contexto WHEB da sessão da API."""
    session = _user_session()
    connection = get_user_connection(
        os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"),
        session,
    )
    try:
        audit = _number("ORACLE_TEST_AUDIT")
        username = str(session["username"])
        establishment = int(session["establishment"])
        transaction, rows, _ = execute_audit_search(
            connection,
            {"nr_seq_analise": audit, "date_filter": "0"},
            username,
            establishment,
        )

        assert transaction > 0
        assert any(row["nrSeqAnalise"] == audit for row in rows)

        # A mesma massa valida o novo filtro por número da carteirinha quando
        # a conta configurada possui uma carteira vinculada.
        cursor = connection.cursor()
        try:
            cursor.execute(
                """
                SELECT MAX(carteira.cd_usuario_plano)
                  FROM pls_conta conta
                  JOIN pls_segurado_carteira carteira
                    ON carteira.nr_seq_segurado = conta.nr_seq_segurado
                 WHERE conta.nr_sequencia = :account
                """,
                account=_number("ORACLE_TEST_ACCOUNT"),
            )
            card_number = cursor.fetchone()[0]
        finally:
            cursor.close()
        if card_number:
            _, card_rows, _ = execute_audit_search(
                connection,
                {
                    "nr_seq_analise": audit,
                    "beneficiary_code": card_number,
                    "date_filter": "0",
                },
                username,
                establishment,
            )
            assert card_rows
            assert all(row["cardNumber"] == card_number for row in card_rows)
    finally:
        connection.close()


def test_interchange_package_reads_a_real_report_context():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_INTERCAMBIO_PCK.OBTER_CABECALHO",
            [_number("ORACLE_TEST_AUDIT"), _number("ORACLE_TEST_ACCOUNT"), result],
        )
        source = result.getvalue()
        assert source.description
        source.close()
        cursor.close()
    finally:
        connection.close()


def test_interchange_package_save_round_trip_is_real_and_rollback_safe():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        report_id = cursor.var(oracledb.NUMBER)
        payload = {
            "nr_seq_conta": _number("ORACLE_TEST_ACCOUNT"),
            "ie_conta_parcial": False,
            "nm_beneficiario": "",
            "nr_requisicao": "",
            "cd_beneficiario": "",
            "ds_idade": "",
            "dt_periodo_inicio": None,
            "dt_periodo_fim": None,
            "dt_internacao": None,
            "dt_alta": None,
            "procedures": [],
            "details": {},
        }
        cursor.callproc(
            "INTERFACE_INTERCAMBIO_PCK.SALVAR_RELATORIO",
            [
                _number("ORACLE_TEST_AUDIT"),
                json.dumps(payload),
                os.getenv("ORACLE_TEST_USER", "t3590"),
                report_id,
            ],
        )
        assert report_id.getvalue() is not None
        connection.rollback()
        cursor.close()
    finally:
        connection.close()


def test_billing_items_package_cursors_are_real():
    """Valida os cursores reais da package de itens faturados."""
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        audit = _number("ORACLE_TEST_AUDIT")
        transaction = _number("ORACLE_TEST_TRANSACTION")
        for procedure in ("OBTER_CABECALHO", "OBTER_ITENS", "OBTER_CONTA_GERAL"):
            result = cursor.var(oracledb.CURSOR)
            cursor.callproc(
                f"INTERFACE_AUDITORIA_ITENS_PCK.{procedure}",
                [audit, transaction, result],
            )
            source = result.getvalue()
            assert source.description, procedure
            source.close()
        cursor.close()
    finally:
        connection.close()


def test_billing_items_package_activation_is_real_and_rollback_safe():
    """Exercita a ativação somente quando explicitamente habilitada."""
    if os.getenv("RUN_ORACLE_ITEM_ACTIVATION") != "1":
        pytest.skip("RUN_ORACLE_ITEM_ACTIVATION=1 não definido")
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        transaction = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_AUDITORIA_ITENS_PCK.ATIVAR",
            [
                _number("ORACLE_TEST_AUDIT"),
                os.getenv("ORACLE_TEST_USER", "t3590"),
                transaction,
            ],
        )
        assert transaction.getvalue() is not None
        connection.rollback()
        cursor.close()
    finally:
        connection.close()


def test_cid_package_saves_reads_and_deletes_positions_rollback_safe():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        audit = _number("ORACLE_TEST_AUDIT")
        cleared = cursor.var(oracledb.DB_TYPE_VARCHAR)
        cursor.callproc("INTERFACE_AUDITORIA_CID_PCK.EXCLUIR", [audit, cleared])
        assert cleared.getvalue() == "OK"

        result = cursor.var(oracledb.DB_TYPE_VARCHAR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.SALVAR_POSICAO",
            [audit, 1, "M17", os.getenv("ORACLE_TEST_USER", "t3590"), result],
        )
        assert result.getvalue() == "M17"

        result = cursor.var(oracledb.DB_TYPE_VARCHAR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.SALVAR_POSICAO",
            [audit, 2, "Z479", os.getenv("ORACLE_TEST_USER", "t3590"), result],
        )
        assert result.getvalue() == "Z479"

        result = cursor.var(oracledb.DB_TYPE_VARCHAR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.SALVAR_POSICAO",
            [audit, 3, "M16", os.getenv("ORACLE_TEST_USER", "t3590"), result],
        )
        assert result.getvalue() == "M16"

        ref_cursor = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.OBTER_AUDITADOS", [audit, ref_cursor]
        )
        rows_cursor = ref_cursor.getvalue()
        try:
            rows = rows_cursor.fetchall()
        finally:
            rows_cursor.close()
        assert [(int(position), code) for position, code, _ in rows] == [
            (1, "M17"),
            (2, "Z479"),
            (3, "M16"),
        ]

        refused_delete = cursor.var(oracledb.DB_TYPE_VARCHAR)
        with pytest.raises(oracledb.DatabaseError) as error:
            cursor.callproc(
                "INTERFACE_AUDITORIA_CID_PCK.EXCLUIR_POSICAO",
                [audit, 1, refused_delete],
            )
        assert error.value.args[0].code == 20002

        deleted_position = cursor.var(oracledb.DB_TYPE_VARCHAR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.EXCLUIR_POSICAO",
            [audit, 2, deleted_position],
        )
        assert deleted_position.getvalue() == "OK"

        ref_cursor = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.OBTER_AUDITADOS", [audit, ref_cursor]
        )
        rows_cursor = ref_cursor.getvalue()
        try:
            remaining_rows = rows_cursor.fetchall()
        finally:
            rows_cursor.close()
        assert [(int(position), code) for position, code, _ in remaining_rows] == [
            (1, "M17"),
            (2, "M16"),
        ]

        refused_delete = cursor.var(oracledb.DB_TYPE_VARCHAR)
        with pytest.raises(oracledb.DatabaseError) as error:
            cursor.callproc(
                "INTERFACE_AUDITORIA_CID_PCK.EXCLUIR_POSICAO",
                [audit, 1, refused_delete],
            )
        assert error.value.args[0].code == 20002

        deleted_position = cursor.var(oracledb.DB_TYPE_VARCHAR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.EXCLUIR_POSICAO",
            [audit, 2, deleted_position],
        )
        assert deleted_position.getvalue() == "OK"

        ref_cursor = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.OBTER_AUDITADOS", [audit, ref_cursor]
        )
        rows_cursor = ref_cursor.getvalue()
        try:
            final_rows = rows_cursor.fetchall()
        finally:
            rows_cursor.close()
        assert [(int(position), code) for position, code, _ in final_rows] == [
            (1, "M17")
        ]

        deleted_position = cursor.var(oracledb.DB_TYPE_VARCHAR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.EXCLUIR_POSICAO",
            [audit, 1, deleted_position],
        )
        assert deleted_position.getvalue() == "OK"

        ref_cursor = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.OBTER_AUDITADOS", [audit, ref_cursor]
        )
        rows_cursor = ref_cursor.getvalue()
        try:
            final_rows = rows_cursor.fetchall()
        finally:
            rows_cursor.close()
        assert final_rows == []

        deleted = cursor.var(oracledb.DB_TYPE_VARCHAR)
        cursor.callproc("INTERFACE_AUDITORIA_CID_PCK.EXCLUIR", [audit, deleted])
        assert deleted.getvalue() == "OK"
        connection.rollback()
        cursor.close()
    finally:
        connection.close()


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


def test_visibility_package_returns_editability_cursor():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_VISIBILIDADE_PCK.OBTER_EDITABILIDADE",
            [
                _number("ORACLE_TEST_AUDIT"),
                os.getenv("ORACLE_TEST_USER", "t3590"),
                "",
                result,
            ],
        )
        source = result.getvalue()
        assert source.description
        assert source.fetchone() is not None
        source.close()
        cursor.close()
    finally:
        connection.close()


def test_observations_package_create_update_delete_is_rollback_safe():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        sequence = cursor.var(oracledb.NUMBER)
        audit = _number("ORACLE_TEST_AUDIT")
        cursor.callproc(
            "INTERFACE_AUDITORIA_OBSERVACOES_PCK.CRIAR_AUDITORIA",
            [
                audit,
                "teste integração",
                os.getenv("ORACLE_TEST_USER", "t3590"),
                sequence,
            ],
        )
        assert sequence.getvalue() is not None
        cursor.callproc(
            "INTERFACE_AUDITORIA_OBSERVACOES_PCK.ALTERAR_AUDITORIA",
            [
                audit,
                sequence.getvalue(),
                "teste integração atualizado",
                os.getenv("ORACLE_TEST_USER", "t3590"),
            ],
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_OBSERVACOES_PCK.EXCLUIR_AUDITORIA",
            [audit, sequence.getvalue()],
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


def test_group_configuration_packages_crud_and_cascade_are_rollback_safe():
    """Exercita os cadastros sem alterar dados core e reverte as gravações."""
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    cursor = connection.cursor()
    role_label_mismatches = []
    try:
        user = os.getenv("ORACLE_TEST_USER", "t3590")
        establishment = os.getenv("ORACLE_TEST_ESTABLISHMENT")
        establishment_filter = "AND classificacao.cd_estabelecimento = :establishment" if establishment else ""
        binds = {"establishment": int(establishment)} if establishment else {}
        cursor.execute(
            f"""
            SELECT classificacao.cd_estabelecimento,
                   classificacao.nr_sequencia,
                   grupo.nr_sequencia
              FROM pls_classif_grupo_auditor classificacao
              JOIN pls_grupo_auditor grupo
                ON grupo.nr_seq_classificacao = classificacao.nr_sequencia
               AND grupo.cd_estabelecimento = classificacao.cd_estabelecimento
             WHERE classificacao.ie_situacao = 'A'
               AND grupo.ie_situacao = 'A'
               {establishment_filter}
               AND ROWNUM = 1
            """,
            binds,
        )
        pair = cursor.fetchone()
        if pair is None:
            pytest.skip("Não há classificação e grupo ativos para testar na conexão escolhida")
        establishment, classification, group = map(int, pair)

        configuration_sequence = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_CADASTRO_CLASSIF_GRUPO_PCK.HABILITAR",
            [classification, establishment, user, configuration_sequence],
        )
        assert configuration_sequence.getvalue() is not None

        catalog = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_CLASSIF_GRUPO_PCK.OBTER_CATALOGO",
            [establishment, catalog],
        )
        catalog_cursor = catalog.getvalue()
        try:
            catalog_rows = catalog_cursor.fetchall()
        finally:
            catalog_cursor.close()
        selected_classification = next(row for row in catalog_rows if row[0] == classification)
        assert selected_classification[6] == "S"

        cursor.callproc(
            "INTERFACE_CADASTRO_CLASSIF_GRUPO_PCK.INATIVAR",
            [classification, establishment, user],
        )
        configured = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_CLASSIF_GRUPO_PCK.OBTER_HABILITADAS",
            [establishment, configured],
        )
        configured_cursor = configured.getvalue()
        try:
            assert all(row[1] != classification for row in configured_cursor.fetchall())
        finally:
            configured_cursor.close()

        cursor.callproc(
            "INTERFACE_CADASTRO_CLASSIF_GRUPO_PCK.HABILITAR",
            [classification, establishment, user, configuration_sequence],
        )
        groups = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_GRUPO_AUDITOR_PCK.OBTER_GRUPOS",
            [classification, establishment, groups],
        )
        groups_cursor = groups.getvalue()
        try:
            active_groups = groups_cursor.fetchall()
        finally:
            groups_cursor.close()
        selected_group = next(row for row in active_groups if row[0] == group)
        assert selected_group[8] in ("S", "N")

        role_configuration = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_CADASTRO_GRUPO_AUDITOR_PCK.SALVAR_PAPEL",
            [classification, group, establishment, "G", user, role_configuration],
        )
        groups = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_GRUPO_AUDITOR_PCK.OBTER_GRUPOS",
            [classification, establishment, groups],
        )
        groups_cursor = groups.getvalue()
        try:
            selected_group = next(row for row in groups_cursor.fetchall() if row[0] == group)
        finally:
            groups_cursor.close()
        assert selected_group[5] == "G"
        if selected_group[6] != "Gestão":
            role_label_mismatches.append(f"G: {selected_group[6]!r} (esperado 'Gestão')")
        assert selected_group[8] == "S"

        cursor.callproc(
            "INTERFACE_CADASTRO_GRUPO_AUDITOR_PCK.INATIVAR_PAPEL",
            [classification, group, establishment, user],
        )
        groups = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_GRUPO_AUDITOR_PCK.OBTER_GRUPOS",
            [classification, establishment, groups],
        )
        groups_cursor = groups.getvalue()
        try:
            selected_group = next(row for row in groups_cursor.fetchall() if row[0] == group)
        finally:
            groups_cursor.close()
        assert selected_group[5] == "G"
        if selected_group[6] != "Gestão":
            role_label_mismatches.append(f"G inativo: {selected_group[6]!r} (esperado 'Gestão')")
        assert selected_group[7] == "I"
        assert selected_group[8] == "N"

        cursor.callproc(
            "INTERFACE_CADASTRO_GRUPO_AUDITOR_PCK.SALVAR_PAPEL",
            [classification, group, establishment, "E", user, role_configuration],
        )
        groups = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_GRUPO_AUDITOR_PCK.OBTER_GRUPOS",
            [classification, establishment, groups],
        )
        groups_cursor = groups.getvalue()
        try:
            selected_group = next(row for row in groups_cursor.fetchall() if row[0] == group)
        finally:
            groups_cursor.close()
        assert selected_group[5] == "E"
        if selected_group[6] != "Enfermagem":
            role_label_mismatches.append(
                f"E: {selected_group[6]!r} (esperado 'Enfermagem')"
            )
        assert selected_group[8] == "S"

        cursor.callproc(
            "INTERFACE_CADASTRO_GRUPO_AUDITOR_PCK.EXCLUIR_PAPEL",
            [classification, group, establishment],
        )
        groups = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_GRUPO_AUDITOR_PCK.OBTER_GRUPOS",
            [classification, establishment, groups],
        )
        groups_cursor = groups.getvalue()
        try:
            selected_group = next(row for row in groups_cursor.fetchall() if row[0] == group)
        finally:
            groups_cursor.close()
        assert selected_group[4] is None
        assert selected_group[5] is None
        assert selected_group[6] is None
        assert selected_group[8] == "N"

        cursor.callproc(
            "INTERFACE_CADASTRO_GRUPO_AUDITOR_PCK.SALVAR_PAPEL",
            [classification, group, establishment, "M", user, role_configuration],
        )
        groups = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_GRUPO_AUDITOR_PCK.OBTER_GRUPOS",
            [classification, establishment, groups],
        )
        groups_cursor = groups.getvalue()
        try:
            selected_group = next(row for row in groups_cursor.fetchall() if row[0] == group)
        finally:
            groups_cursor.close()
        assert selected_group[5] == "M"
        if selected_group[6] != "Médica":
            role_label_mismatches.append(f"M: {selected_group[6]!r} (esperado 'Médica')")
        assert selected_group[8] == "S"

        linked_groups_deleted = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_CADASTRO_CLASSIF_GRUPO_PCK.EXCLUIR",
            [classification, establishment, linked_groups_deleted],
        )
        assert linked_groups_deleted.getvalue() >= 1

        cursor.execute(
            """
            SELECT COUNT(*)
              FROM interface_classificacao_grupo_auditor
             WHERE nr_seq_classificacao = :classification
               AND cd_estabelecimento = :establishment
            """,
            classification=classification,
            establishment=establishment,
        )
        assert cursor.fetchone()[0] == 0
        cursor.execute(
            """
            SELECT COUNT(*)
              FROM interface_grupo_auditor_config
             WHERE nr_seq_classificacao = :classification
               AND cd_estabelecimento = :establishment
            """,
            classification=classification,
            establishment=establishment,
        )
        assert cursor.fetchone()[0] == 0

        # As duas linhas do catálogo core precisam continuar ativas e presentes.
        cursor.execute(
            """
            SELECT COUNT(*)
              FROM pls_classif_grupo_auditor classificacao
              JOIN pls_grupo_auditor grupo
                ON grupo.nr_seq_classificacao = classificacao.nr_sequencia
               AND grupo.cd_estabelecimento = classificacao.cd_estabelecimento
             WHERE classificacao.nr_sequencia = :classification
               AND grupo.nr_sequencia = :group_sequence
               AND classificacao.cd_estabelecimento = :establishment
               AND classificacao.ie_situacao = 'A'
               AND grupo.ie_situacao = 'A'
            """,
            classification=classification,
            group_sequence=group,
            establishment=establishment,
        )
        assert cursor.fetchone()[0] == 1
        assert role_label_mismatches == [], "; ".join(role_label_mismatches)
    finally:
        try:
            connection.rollback()
        finally:
            cursor.close()
            connection.close()
