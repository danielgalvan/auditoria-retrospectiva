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
from app.services.profile_switching_data import get_available_profiles
from app.services.responsible_groups_data import get_responsible_groups
from app.services.user_session_data import get_user_profile_for_login_from_database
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


def test_responsible_groups_match_enabled_classifications_and_configured_roles():
    establishment = _number("ORACLE_TEST_ESTABLISHMENT")
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        actual = get_responsible_groups(connection, establishment)
        cursor = connection.cursor()
        try:
            cursor.execute(
                """
                SELECT grupo.nr_sequencia,
                       grupo.nm_grupo_auditor,
                       configuracao.ie_papel
                  FROM pls_grupo_auditor grupo
                  JOIN pls_classif_grupo_auditor classificacao_core
                    ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
                   AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
                   AND classificacao_core.ie_situacao = 'A'
                  JOIN interface_classificacao_grupo_auditor classificacao
                    ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
                   AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
                   AND classificacao.ie_situacao = 'A'
                  LEFT JOIN interface_grupo_auditor_config configuracao
                    ON configuracao.nr_seq_grupo_auditor = grupo.nr_sequencia
                   AND configuracao.nr_seq_classificacao = grupo.nr_seq_classificacao
                   AND configuracao.cd_estabelecimento = grupo.cd_estabelecimento
                   AND configuracao.ie_situacao = 'A'
                 WHERE grupo.ie_situacao = 'A'
                   AND grupo.cd_estabelecimento = :establishment
                 ORDER BY grupo.nm_grupo_auditor, grupo.nr_sequencia
                """,
                establishment=establishment,
            )
            expected = [
                {
                    "id": row[0],
                    "name": str(row[1]).strip(),
                    "role": str(row[2]).strip().upper() or None
                    if row[2] is not None
                    else None,
                }
                for row in cursor.fetchall()
            ]
        finally:
            cursor.close()

        assert actual == expected
    finally:
        connection.close()


def test_audit_search_uses_the_initialized_tasy_context():
    """A pesquisa nativa deve rodar com o contexto WHEB da sessão da API."""
    session = _user_session()
    connection_name = os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos")
    profile_code, _, _ = get_user_profile_for_login_from_database(
        connection_name, str(session["username"])
    )
    if profile_code is None:
        pytest.skip("O usuário Oracle de teste não possui perfil efetivo.")
    catalog_connection = get_connection(connection_name)
    try:
        eligible_profiles = get_available_profiles(
            catalog_connection, str(session["username"])
        )
    finally:
        catalog_connection.close()
    if profile_code not in {profile["profileCode"] for profile in eligible_profiles}:
        pytest.skip("O perfil efetivo do usuário não está configurado para auditoria.")
    session["profile_code"] = profile_code
    connection = get_user_connection(
        connection_name,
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
            profile_code,
        )

        assert transaction > 0
        assert any(row["nrSeqAnalise"] == audit for row in rows)

        audit_row = next(row for row in rows if row["nrSeqAnalise"] == audit)
        cursor = connection.cursor()
        try:
            cursor.execute(
                """
                SELECT temp.nr_seq_grupo_auditor
                  FROM pls_analise_conta_temp temp
                 WHERE temp.nr_sequencia = :p_audit_id
                   AND temp.nr_id_transacao = :p_transaction_id
                   AND temp.cd_estabelecimento = :p_establishment
                """,
                p_audit_id=audit,
                p_transaction_id=transaction,
                p_establishment=establishment,
            )
            current_group = cursor.fetchone()[0]
            cursor.execute(
                """
                SELECT configuracao.ie_papel
                  FROM pls_analise_conta_temp temp
                  JOIN pls_grupo_auditor grupo
                    ON grupo.nr_sequencia = temp.nr_seq_grupo_auditor
                   AND grupo.ie_situacao = 'A'
                  JOIN pls_classif_grupo_auditor classificacao_core
                    ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
                   AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
                   AND classificacao_core.ie_situacao = 'A'
                  JOIN interface_classificacao_grupo_auditor classificacao
                    ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
                   AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
                   AND classificacao.ie_situacao = 'A'
                  JOIN interface_grupo_auditor_config configuracao
                    ON configuracao.nr_seq_grupo_auditor = grupo.nr_sequencia
                   AND configuracao.nr_seq_classificacao = grupo.nr_seq_classificacao
                   AND configuracao.cd_estabelecimento = grupo.cd_estabelecimento
                   AND configuracao.ie_situacao = 'A'
                   WHERE temp.nr_sequencia = :p_audit_id
                     AND temp.nr_id_transacao = :p_transaction_id
                     AND grupo.cd_estabelecimento = :p_establishment
                """,
                p_audit_id=audit,
                p_transaction_id=transaction,
                p_establishment=establishment,
            )
            configured_role = cursor.fetchone()
        finally:
            cursor.close()

        _, no_group_rows, no_group_parameters = execute_audit_search(
            connection,
            {"nr_seq_analise": audit, "group_role": "N", "date_filter": "0"},
            username,
            establishment,
            profile_code,
        )
        assert "interface_papel_grupo=N" in no_group_parameters
        assert (audit in {row["nrSeqAnalise"] for row in no_group_rows}) is (
            current_group is None
        )

        _, other_group_rows, other_group_parameters = execute_audit_search(
            connection,
            {"nr_seq_analise": audit, "group_role": "O", "date_filter": "0"},
            username,
            establishment,
            profile_code,
        )
        assert "interface_papel_grupo=O" in other_group_parameters
        assert (audit in {row["nrSeqAnalise"] for row in other_group_rows}) is (
            current_group is not None and not configured_role
        )

        if configured_role:
            _, role_rows, role_parameters = execute_audit_search(
                connection,
                {
                    "nr_seq_analise": audit,
                    "group_role": str(configured_role[0]).strip().upper(),
                    "date_filter": "0",
                },
                username,
                establishment,
                profile_code,
            )
            assert "interface_papel_grupo=" in role_parameters
            assert any(row["nrSeqAnalise"] == audit for row in role_rows)

        provider_code = audit_row.get("providerCode")
        if provider_code:
            _, provider_rows, _ = execute_audit_search(
                connection,
                {
                    "nr_seq_analise": audit,
                    "provider_code": provider_code,
                    "date_filter": "0",
                },
                username,
                establishment,
                profile_code,
            )
            assert any(row["nrSeqAnalise"] == audit for row in provider_rows)

        # Usa a carteirinha da própria auditoria para dispensar massa independente.
        card_number = audit_row.get("cardNumber")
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
                profile_code,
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


def test_audit_packages_use_active_interface_classifications():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    cursor = None
    try:
        cursor = connection.cursor()
        audit = _number("ORACLE_TEST_AUDIT")
        username = os.getenv("ORACLE_TEST_USER", "t3590")

        def get_editability_row():
            result = cursor.var(oracledb.CURSOR)
            cursor.callproc(
                "INTERFACE_AUDITORIA_VISIBILIDADE_PCK.OBTER_EDITABILIDADE",
                [audit, username, "", result],
            )
            result_cursor = result.getvalue()
            try:
                return result_cursor.fetchone()
            finally:
                result_cursor.close()

        def get_listing_status():
            result = cursor.var(oracledb.CURSOR)
            cursor.callproc(
                "INTERFACE_AUDITORIA_LISTAGEM_PCK.OBTER",
                [json.dumps({"nr_seq_analise": audit}), result],
            )
            result_cursor = result.getvalue()
            try:
                row = result_cursor.fetchone()
                return row[21] if row else None
            finally:
                result_cursor.close()

        def get_group_technical_flag(group):
            cursor.execute(
                "SELECT INTERFACE_AUDITORIA_CALCULOS_PCK.GRUPO_E_TECNICO(:p_group) FROM dual",
                p_group=group,
            )
            return str(cursor.fetchone()[0]).strip().upper()

        before = get_editability_row()
        if not before or before[2] is None:
            pytest.skip("A auditoria Oracle de teste não possui grupo atual.")
        if str(before[8] or "").strip().upper() != "S":
            pytest.skip("O grupo atual não está em uma classificação habilitada.")
        assert get_group_technical_flag(before[2]) == "S"
        listing_status_before = get_listing_status()
        if listing_status_before is None:
            pytest.skip("A auditoria Oracle de teste não aparece na listagem.")

        cursor.execute(
            """
            SELECT grupo.nr_seq_classificacao, grupo.cd_estabelecimento
              FROM pls_grupo_auditor grupo
             WHERE grupo.nr_sequencia = :p_group
               AND grupo.ie_situacao = 'A'
            """,
            p_group=before[2],
        )
        classification = cursor.fetchone()
        if not classification:
            pytest.skip("O grupo atual não está ativo no catálogo Tasy.")

        cursor.execute(
            """
            UPDATE interface_classificacao_grupo_auditor
               SET ie_situacao = 'I',
                   dt_atualizacao = SYSDATE
             WHERE nr_seq_classificacao = :p_classification
               AND cd_estabelecimento = :p_establishment
               AND ie_situacao = 'A'
            """,
            p_classification=classification[0],
            p_establishment=classification[1],
        )
        assert cursor.rowcount == 1

        after = get_editability_row()
        assert after is not None
        assert str(after[8] or "").strip().upper() == "N"
        assert get_group_technical_flag(before[2]) == "N"
        assert get_listing_status() in {
            "Auditoria técnica finalizada",
            "Em etapa anterior à auditoria técnica",
        }
    finally:
        if cursor is not None:
            connection.rollback()
            cursor.close()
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


def test_profile_configuration_package_catalog_access_and_save_are_rollback_safe():
    """Valida o catálogo elegível, o papel local e a autorização sem persistir alterações."""
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    cursor = connection.cursor()
    try:
        catalog = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_PERFIL_AUDITORIA_PCK.OBTER_CATALOGO",
            [None, catalog],
        )
        catalog_cursor = catalog.getvalue()
        try:
            rows = catalog_cursor.fetchall()
        finally:
            catalog_cursor.close()

        eligible = next((row for row in rows if row[5] == "S"), None)
        if eligible is None:
            pytest.skip("Não há perfil ativo da função 1284 com ie_html5 = 'S'")

        profile_code = int(eligible[0])
        role = eligible[2] if eligible[2] in {"G", "E", "M"} else "E"
        user = os.getenv("ORACLE_TEST_USER", "t3590")
        cursor.callproc(
            "INTERFACE_CADASTRO_PERFIL_AUDITORIA_PCK.SALVAR_PAPEL",
            [profile_code, role, user],
        )

        catalog = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_PERFIL_AUDITORIA_PCK.OBTER_CATALOGO",
            [str(profile_code), catalog],
        )
        catalog_cursor = catalog.getvalue()
        try:
            saved = next(row for row in catalog_cursor.fetchall() if int(row[0]) == profile_code)
        finally:
            catalog_cursor.close()
        assert saved[2] == role
        assert saved[4] == "A"
        assert saved[5] == "S"

        open_mode = cursor.var(str, size=1)
        can_manage = cursor.var(str, size=1)
        cursor.callproc(
            "INTERFACE_CADASTRO_PERFIL_AUDITORIA_PCK.OBTER_ACESSO",
            [user, profile_code, open_mode, can_manage],
        )
        assert open_mode.getvalue() in {"S", "N"}
        assert can_manage.getvalue() in {"S", "N"}

        # O lote precisa ser uma única chamada ao package e aplicar o mesmo papel
        # a todos os códigos. Definir Gestão só adiciona/ mantém gestores, sem
        # remover o último gestor válido como efeito colateral do teste.
        bulk_codes = [int(row[0]) for row in rows if row[5] == "S"][:2]
        updated_count = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_CADASTRO_PERFIL_AUDITORIA_PCK.SALVAR_PAPEIS",
            [json.dumps(bulk_codes), "G", user, updated_count],
        )
        assert updated_count.getvalue() == len(bulk_codes)

        for bulk_code in bulk_codes:
            catalog = cursor.var(oracledb.CURSOR)
            cursor.callproc(
                "INTERFACE_CADASTRO_PERFIL_AUDITORIA_PCK.OBTER_CATALOGO",
                [str(bulk_code), catalog],
            )
            catalog_cursor = catalog.getvalue()
            try:
                bulk_saved = next(
                    row for row in catalog_cursor.fetchall() if int(row[0]) == bulk_code
                )
            finally:
                catalog_cursor.close()
            assert bulk_saved[2] == "G"
            assert bulk_saved[4] == "A"
            assert bulk_saved[5] == "S"
    finally:
        try:
            connection.rollback()
        finally:
            cursor.close()
            connection.close()


def test_profile_configuration_package_rejects_changes_to_last_valid_manager():
    """As três operações de manutenção protegem o último Gestão real do Tasy."""
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    cursor = connection.cursor()
    user = os.getenv("ORACLE_TEST_USER", "t3590")
    package = "INTERFACE_CADASTRO_PERFIL_AUDITORIA_PCK"
    try:
        cursor.execute(
            """
            SELECT c.cd_perfil
              FROM interface_perfil_auditoria_config c
             WHERE c.ie_papel = 'G'
               AND c.ie_situacao = 'A'
               AND EXISTS (
                   SELECT 1
                     FROM perfil p
                    WHERE p.cd_perfil = c.cd_perfil
                      AND p.ie_situacao = 'A'
                      AND EXISTS (
                          SELECT 1
                            FROM funcao_perfil fp
                           WHERE fp.cd_perfil = p.cd_perfil
                             AND fp.cd_funcao = 1284
                             AND fp.ie_html5 = 'S'
                      )
               )
               AND EXISTS (
                   SELECT 1
                     FROM usuario_perfil up
                    WHERE up.cd_perfil = c.cd_perfil
               )
             ORDER BY c.cd_perfil
            """
        )
        managers = [int(row[0]) for row in cursor.fetchall()]

        if managers:
            keeper = managers[0]
            for profile_code in managers[1:]:
                cursor.callproc(f"{package}.INATIVAR_PAPEL", [profile_code, user])
        else:
            cursor.execute(
                """
                SELECT p.cd_perfil
                  FROM perfil p
                 WHERE p.ie_situacao = 'A'
                   AND EXISTS (
                       SELECT 1
                         FROM funcao_perfil fp
                        WHERE fp.cd_perfil = p.cd_perfil
                          AND fp.cd_funcao = 1284
                          AND fp.ie_html5 = 'S'
                   )
                   AND EXISTS (
                       SELECT 1
                         FROM usuario_perfil up
                        WHERE up.cd_perfil = p.cd_perfil
                   )
                   AND ROWNUM = 1
                """
            )
            candidate = cursor.fetchone()
            if candidate is None:
                pytest.skip("Não há perfil elegível associado a usuário para testar o último Gestão")
            keeper = int(candidate[0])
            cursor.callproc(f"{package}.SALVAR_PAPEL", [keeper, "G", user])

        for procedure, parameters in (
            ("SALVAR_PAPEL", [keeper, "E", user]),
            ("INATIVAR_PAPEL", [keeper, user]),
            ("EXCLUIR_PAPEL", [keeper]),
        ):
            with pytest.raises(oracledb.DatabaseError, match="ORA-20024"):
                cursor.callproc(f"{package}.{procedure}", parameters)

            cursor.execute(
                """
                SELECT ie_papel, ie_situacao
                  FROM interface_perfil_auditoria_config
                 WHERE cd_perfil = :profile_code
                """,
                profile_code=keeper,
            )
            assert cursor.fetchone() == ("G", "A")
    finally:
        try:
            connection.rollback()
        finally:
            cursor.close()
            connection.close()


def test_profile_configuration_package_rolls_back_partial_bulk_role_updates():
    """Uma falha no meio do lote não deixa os perfis anteriores alterados."""
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    cursor = connection.cursor()
    try:
        catalog = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_PERFIL_AUDITORIA_PCK.OBTER_CATALOGO",
            [None, catalog],
        )
        catalog_cursor = catalog.getvalue()
        try:
            rows = catalog_cursor.fetchall()
        finally:
            catalog_cursor.close()

        candidate = next(
            (
                row
                for row in rows
                if row[5] == "S" and (row[2] != "G" or row[4] != "A")
            ),
            None,
        )
        if candidate is None:
            pytest.skip("Todos os perfis elegíveis já estão ativos como Gestão")

        profile_code = int(candidate[0])
        cursor.execute(
            """
            SELECT ie_papel, ie_situacao, nm_usuario
              FROM interface_perfil_auditoria_config
             WHERE cd_perfil = :profile_code
            """,
            profile_code=profile_code,
        )
        before = cursor.fetchone()

        with pytest.raises(oracledb.DatabaseError, match="ORA-20023"):
            total = cursor.var(oracledb.NUMBER)
            cursor.callproc(
                "INTERFACE_CADASTRO_PERFIL_AUDITORIA_PCK.SALVAR_PAPEIS",
                [
                    json.dumps([profile_code, -999999]),
                    "G",
                    "codex_atomicity_test",
                    total,
                ],
            )

        cursor.execute(
            """
            SELECT ie_papel, ie_situacao, nm_usuario
              FROM interface_perfil_auditoria_config
             WHERE cd_perfil = :profile_code
            """,
            profile_code=profile_code,
        )
        assert cursor.fetchone() == before
    finally:
        try:
            connection.rollback()
        finally:
            cursor.close()
            connection.close()


def test_profile_session_package_lists_and_restores_last_profile_rollback_safe():
    """O último perfil é restaurado apenas se continuar elegível para o usuário."""
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    cursor = connection.cursor()
    username = os.getenv("ORACLE_TEST_PROFILE_USER", os.getenv("ORACLE_TEST_USER", "t3590"))
    try:
        profiles = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_PERFIL_SESSAO_PCK.OBTER_PERFIS_USUARIO",
            [username, profiles],
        )
        profile_cursor = profiles.getvalue()
        try:
            rows = profile_cursor.fetchall()
        finally:
            profile_cursor.close()

        if not rows:
            pytest.skip("O usuário de teste não possui perfis de auditoria elegíveis")

        selected_profile = int(rows[0][0])
        cursor.execute(
            """
            SELECT cd_perfil
              FROM interface_ultimo_perfil_auditoria
             WHERE UPPER(TRIM(nm_usuario)) = UPPER(TRIM(:username))
            """,
            username=username,
        )
        previous = cursor.fetchone()

        cursor.callproc(
            "INTERFACE_PERFIL_SESSAO_PCK.SALVAR_ULTIMO_PERFIL",
            [username, selected_profile],
        )
        initial_profile = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_AUDITORIA_USUARIO_PCK.PERFIL_INICIAL",
            [username, initial_profile],
        )
        effective_profile = cursor.var(oracledb.NUMBER)
        description = cursor.var(str, size=255)
        cursor.callproc(
            "INTERFACE_PERFIL_SESSAO_PCK.RESOLVER_PERFIL_LOGIN",
            [username, initial_profile.getvalue(), effective_profile, description],
        )
        assert int(effective_profile.getvalue()) == selected_profile
        assert str(description.getvalue()).strip()

        connection.rollback()
        cursor.execute(
            """
            SELECT cd_perfil
              FROM interface_ultimo_perfil_auditoria
             WHERE UPPER(TRIM(nm_usuario)) = UPPER(TRIM(:username))
            """,
            username=username,
        )
        assert cursor.fetchone() == previous

        with pytest.raises(oracledb.DatabaseError, match="ORA-20051"):
            cursor.callproc(
                "INTERFACE_PERFIL_SESSAO_PCK.SALVAR_ULTIMO_PERFIL",
                [username, -999999],
            )
    finally:
        try:
            connection.rollback()
        finally:
            cursor.close()
            connection.close()


def test_profile_session_package_falls_back_to_tasy_initial_when_last_profile_is_no_longer_eligible():
    """Um perfil gravado que perdeu elegibilidade não é restaurado no login."""
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    cursor = connection.cursor()
    username = os.getenv("ORACLE_TEST_PROFILE_USER", os.getenv("ORACLE_TEST_USER", "t3590"))
    try:
        initial_profile = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_AUDITORIA_USUARIO_PCK.PERFIL_INICIAL",
            [username, initial_profile],
        )
        if initial_profile.getvalue() is None:
            pytest.skip("O usuário de teste não possui perfil inicial no Tasy")

        cursor.execute(
            """
            SELECT MIN(p.cd_perfil)
              FROM perfil p
             WHERE p.ie_situacao = 'A'
               AND EXISTS (
                   SELECT 1
                     FROM funcao_perfil fp
                    WHERE fp.cd_perfil = p.cd_perfil
                      AND fp.cd_funcao = 1284
                      AND fp.ie_html5 = 'S'
               )
               AND p.cd_perfil <> :initial_code
               AND (
                   NOT EXISTS (
                       SELECT 1 FROM usuario_perfil up
                        WHERE up.cd_perfil = p.cd_perfil
                          AND UPPER(TRIM(up.nm_usuario)) = UPPER(TRIM(:username))
                   )
                   OR NOT EXISTS (
                       SELECT 1 FROM interface_perfil_auditoria_config cfg
                        WHERE cfg.cd_perfil = p.cd_perfil
                          AND cfg.ie_situacao = 'A'
                   )
               )
            """,
            username=username,
            initial_code=int(initial_profile.getvalue()),
        )
        unavailable_profile = cursor.fetchone()[0]
        if unavailable_profile is None:
            pytest.skip("Não há perfil obsoleto disponível para validar o fallback")

        cursor.execute(
            """
            MERGE INTO interface_ultimo_perfil_auditoria destino
            USING (SELECT UPPER(TRIM(:username)) nm_usuario FROM dual) origem
               ON (UPPER(TRIM(destino.nm_usuario)) = origem.nm_usuario)
            WHEN MATCHED THEN
                UPDATE SET destino.cd_perfil = :profile_code,
                           destino.dt_atualizacao = SYSDATE
            WHEN NOT MATCHED THEN
                INSERT (nm_usuario, cd_perfil, dt_atualizacao)
                VALUES (origem.nm_usuario, :profile_code, SYSDATE)
            """,
            username=username,
            profile_code=int(unavailable_profile),
        )

        effective_profile = cursor.var(oracledb.NUMBER)
        description = cursor.var(str, size=255)
        cursor.callproc(
            "INTERFACE_PERFIL_SESSAO_PCK.RESOLVER_PERFIL_LOGIN",
            [username, initial_profile.getvalue(), effective_profile, description],
        )
        assert int(effective_profile.getvalue()) == int(initial_profile.getvalue())
    finally:
        try:
            connection.rollback()
        finally:
            cursor.close()
            connection.close()
