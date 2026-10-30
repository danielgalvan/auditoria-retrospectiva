"""Integração Oracle para busca e visibilidade de auditorias."""

import json
import os

import oracledb
import pytest

from app.database.connection import get_connection
from app.services.audit.listing.audit_search_executor import execute_audit_search
from app.services.admin.profiles.profile_switching_data import get_available_profiles
from app.services.audit.workflow.responsible_groups_data import get_responsible_groups
from app.services.auth.session.user_connection import get_user_connection
from app.services.auth.session.user_session_data import get_user_profile_for_login_from_database
from tests.oracle_helpers import _number, _user_session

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
        transaction, rows, _, _ = execute_audit_search(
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

        _, no_group_rows, no_group_parameters, _ = execute_audit_search(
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

        _, other_group_rows, other_group_parameters, _ = execute_audit_search(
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
            _, role_rows, role_parameters, _ = execute_audit_search(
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
            _, provider_rows, _, _ = execute_audit_search(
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

        provider_protocol = audit_row.get("providerProtocolNumber")
        if provider_protocol and provider_protocol != "—":
            _, provider_protocol_rows, provider_protocol_parameters, _ = execute_audit_search(
                connection,
                {
                    "nr_seq_analise": audit,
                    "provider_protocol": provider_protocol,
                    "date_filter": "0",
                },
                username,
                establishment,
                profile_code,
            )
            assert f"nr_protocolo_prestador={provider_protocol}" in provider_protocol_parameters
            matching_audit = next(
                row for row in provider_protocol_rows if row["nrSeqAnalise"] == audit
            )
            assert matching_audit["providerProtocolNumber"] == provider_protocol

        # Usa a carteirinha da própria auditoria para dispensar massa independente.
        card_number = audit_row.get("cardNumber")
        if card_number:
            _, card_rows, _, _ = execute_audit_search(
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
