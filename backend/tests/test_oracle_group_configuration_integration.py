"""Integração Oracle do cadastro de classificações e grupos de auditoria."""

import os

import oracledb
import pytest

from app.database.connection import get_connection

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
