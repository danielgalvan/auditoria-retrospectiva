"""Integração Oracle de configuração e troca de perfil de auditoria."""

import json
import os

import oracledb
import pytest

from app.database.connection import get_connection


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
            saved = next(
                row for row in catalog_cursor.fetchall() if int(row[0]) == profile_code
            )
        finally:
            catalog_cursor.close()
        assert saved[2] == role
        assert saved[4] == "A"
        assert saved[5] == "S"

        open_mode = cursor.var(str, size=1)
        can_manage = cursor.var(str, size=1)
        bootstrap_role = cursor.var(str, size=1)
        cursor.callproc(
            "INTERFACE_CADASTRO_PERFIL_AUDITORIA_PCK.OBTER_ACESSO",
            [user, profile_code, open_mode, can_manage, bootstrap_role],
        )
        assert open_mode.getvalue() in {"S", "N"}
        assert can_manage.getvalue() in {"S", "N"}
        assert bootstrap_role.getvalue() in {"G", None}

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
            "DELETE FROM interface_usuario_auditoria_config WHERE ie_papel = 'G'"
        )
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
                     JOIN interface_usuario_auditoria_elegivel_v elegivel
                       ON elegivel.nm_usuario = UPPER(TRIM(up.nm_usuario))
                    WHERE up.cd_perfil = c.cd_perfil
                      AND NOT EXISTS (
                          SELECT 1
                            FROM interface_usuario_auditoria_config usuario_config
                           WHERE usuario_config.nm_usuario = elegivel.nm_usuario
                      )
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
                         JOIN interface_usuario_auditoria_elegivel_v elegivel
                           ON elegivel.nm_usuario = UPPER(TRIM(up.nm_usuario))
                        WHERE up.cd_perfil = p.cd_perfil
                          AND NOT EXISTS (
                              SELECT 1
                                FROM interface_usuario_auditoria_config usuario_config
                               WHERE usuario_config.nm_usuario = elegivel.nm_usuario
                          )
                   )
                   AND ROWNUM = 1
                """
            )
            candidate = cursor.fetchone()
            if candidate is None:
                pytest.skip(
                    "Não há perfil elegível associado a usuário para testar o último Gestão"
                )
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
            (row for row in rows if row[5] == "S" and (row[2] != "G" or row[4] != "A")),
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
    username = os.getenv(
        "ORACLE_TEST_PROFILE_USER", os.getenv("ORACLE_TEST_USER", "t3590")
    )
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
    username = os.getenv(
        "ORACLE_TEST_PROFILE_USER", os.getenv("ORACLE_TEST_USER", "t3590")
    )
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
