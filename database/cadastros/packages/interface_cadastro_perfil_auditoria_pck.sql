/* Catálogo e papéis dos perfis de auditoria, sem alterar tabelas do Tasy. */
CREATE OR REPLACE PACKAGE interface_cadastro_perfil_auditoria_pck AS
    /* Lista perfis elegíveis do Tasy e configurações já existentes na interface. */
    PROCEDURE obter_catalogo(
        p_busca  IN VARCHAR2,
        p_cursor OUT SYS_REFCURSOR
    );

    /* Informa se algum papel Gestão existe e se o usuário atual pode acessar Cadastros. */
    PROCEDURE obter_acesso(
        p_usuario       IN VARCHAR2,
        p_perfil_atual  IN NUMBER,
        p_modo_aberto   OUT VARCHAR2,
        p_pode_acessar  OUT VARCHAR2,
        p_papel_bootstrap OUT VARCHAR2
    );

    /* Inclui ou atualiza o papel de um perfil ativo e elegível do Tasy. */
    PROCEDURE salvar_papel(
        p_cd_perfil IN NUMBER,
        p_papel     IN CHAR,
        p_usuario   IN VARCHAR2
    );

    /* Aplica o mesmo papel a vários perfis de forma atômica. */
    PROCEDURE salvar_papeis(
        p_perfis_json IN CLOB,
        p_papel       IN CHAR,
        p_usuario     IN VARCHAR2,
        p_total       OUT NUMBER
    );

    /* Inativa a configuração local, preservando o histórico. */
    PROCEDURE inativar_papel(
        p_cd_perfil IN NUMBER,
        p_usuario   IN VARCHAR2
    );

    /* Exclui somente a configuração local do perfil. */
    PROCEDURE excluir_papel(
        p_cd_perfil IN NUMBER
    );
END interface_cadastro_perfil_auditoria_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_cadastro_perfil_auditoria_pck AS
    FUNCTION perfil_elegivel(p_cd_perfil IN NUMBER) RETURN BOOLEAN IS
        v_total NUMBER;
    BEGIN
        SELECT COUNT(*)
          INTO v_total
          FROM perfil p
         WHERE p.cd_perfil = p_cd_perfil
           AND p.ie_situacao = 'A'
           AND EXISTS (
               SELECT 1
                 FROM funcao_perfil fp
                WHERE fp.cd_perfil = p.cd_perfil
                  AND fp.cd_funcao = 1284
                  AND fp.ie_html5 = 'S'
           );

        RETURN v_total > 0;
    END perfil_elegivel;

    FUNCTION contar_gestores_elegiveis(p_excluir_perfil IN NUMBER DEFAULT NULL)
        RETURN NUMBER
    IS
        v_total_perfis   NUMBER;
        v_total_usuarios NUMBER;
    BEGIN
        SELECT COUNT(*)
          INTO v_total_perfis
          FROM interface_perfil_auditoria_config c
         WHERE c.ie_papel = 'G'
           AND c.ie_situacao = 'A'
           AND (p_excluir_perfil IS NULL OR c.cd_perfil <> p_excluir_perfil)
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
                 JOIN interface_usuario_auditoria_elegivel_v ue
                   ON ue.nm_usuario = UPPER(TRIM(up.nm_usuario))
                WHERE up.cd_perfil = c.cd_perfil
                  AND NOT EXISTS (
                      SELECT 1
                        FROM interface_usuario_auditoria_config uc
                       WHERE uc.nm_usuario = ue.nm_usuario
                  )
           );

        SELECT COUNT(*)
          INTO v_total_usuarios
          FROM interface_usuario_auditoria_config uc
          JOIN interface_usuario_auditoria_elegivel_v ue
            ON ue.nm_usuario = uc.nm_usuario
         WHERE uc.ie_papel = 'G';

        RETURN v_total_perfis + v_total_usuarios;
    END contar_gestores_elegiveis;

    PROCEDURE obter_catalogo(
        p_busca  IN VARCHAR2,
        p_cursor OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_cursor FOR
            WITH perfis_elegiveis AS (
                SELECT p.cd_perfil,
                       p.ds_perfil
                  FROM perfil p
                 WHERE p.ie_situacao = 'A'
                   AND EXISTS (
                       SELECT 1
                         FROM funcao_perfil fp
                        WHERE fp.cd_perfil = p.cd_perfil
                          AND fp.cd_funcao = 1284
                          AND fp.ie_html5 = 'S'
                   )
            )
            SELECT COALESCE(perfil.cd_perfil, configuracao.cd_perfil) cd_perfil,
                   COALESCE(perfil.ds_perfil, configuracao.ds_perfil) ds_perfil,
                   configuracao.ie_papel,
                   CASE configuracao.ie_papel
                       WHEN 'G' THEN 'Gestão'
                       WHEN 'E' THEN 'Enfermagem'
                       WHEN 'M' THEN 'Médica'
                   END ds_papel,
                   CASE
                       WHEN configuracao.cd_perfil IS NULL THEN 'N'
                       ELSE configuracao.ie_situacao
                   END ie_situacao_configuracao,
                   CASE
                       WHEN perfil.cd_perfil IS NOT NULL THEN 'S'
                       ELSE 'N'
                   END ie_elegivel
              FROM perfis_elegiveis perfil
              FULL OUTER JOIN interface_perfil_auditoria_config configuracao
                ON configuracao.cd_perfil = perfil.cd_perfil
             WHERE p_busca IS NULL
                OR UPPER(COALESCE(perfil.ds_perfil, configuracao.ds_perfil))
                   LIKE '%' || UPPER(TRIM(p_busca)) || '%'
                OR TO_CHAR(COALESCE(perfil.cd_perfil, configuracao.cd_perfil))
                   LIKE '%' || TRIM(p_busca) || '%'
             ORDER BY COALESCE(perfil.ds_perfil, configuracao.ds_perfil),
                      COALESCE(perfil.cd_perfil, configuracao.cd_perfil);
    END obter_catalogo;

    PROCEDURE obter_acesso(
        p_usuario       IN VARCHAR2,
        p_perfil_atual  IN NUMBER,
        p_modo_aberto   OUT VARCHAR2,
        p_pode_acessar  OUT VARCHAR2,
        p_papel_bootstrap OUT VARCHAR2
    ) IS
        v_gestores_elegiveis NUMBER;
        v_perfil_do_usuario  NUMBER;
        v_papel_usuario      VARCHAR2(1);
        v_gestor_atual       NUMBER;
        v_usuario_elegivel   NUMBER;
    BEGIN
        p_papel_bootstrap := NULL;
        v_gestores_elegiveis := contar_gestores_elegiveis;

        IF v_gestores_elegiveis = 0 THEN
            p_modo_aberto := 'S';
            p_pode_acessar := 'S';
            SELECT COUNT(*)
              INTO v_usuario_elegivel
              FROM interface_usuario_auditoria_elegivel_v
             WHERE nm_usuario = UPPER(TRIM(p_usuario));
            IF v_usuario_elegivel > 0 THEN
                p_papel_bootstrap := 'G';
            END IF;
            RETURN;
        END IF;

        p_modo_aberto := 'N';
        p_pode_acessar := 'N';

        IF p_usuario IS NULL THEN
            RETURN;
        END IF;

        SELECT MAX(uc.ie_papel)
          INTO v_papel_usuario
          FROM interface_usuario_auditoria_config uc
          JOIN interface_usuario_auditoria_elegivel_v ue
            ON ue.nm_usuario = uc.nm_usuario
         WHERE uc.nm_usuario = UPPER(TRIM(p_usuario));

        IF v_papel_usuario IS NOT NULL THEN
            IF v_papel_usuario = 'G' THEN
                p_pode_acessar := 'S';
            END IF;
            RETURN;
        END IF;

        IF p_perfil_atual IS NULL THEN
            RETURN;
        END IF;

        SELECT COUNT(*)
          INTO v_perfil_do_usuario
          FROM usuario_perfil up
         WHERE up.nm_usuario = p_usuario
           AND up.cd_perfil = p_perfil_atual;

        IF v_perfil_do_usuario = 0 OR NOT perfil_elegivel(p_perfil_atual) THEN
            RETURN;
        END IF;

        SELECT COUNT(*)
          INTO v_gestor_atual
          FROM interface_perfil_auditoria_config c
         WHERE c.cd_perfil = p_perfil_atual
           AND c.ie_papel = 'G'
           AND c.ie_situacao = 'A';

        IF v_gestor_atual > 0 THEN
            p_pode_acessar := 'S';
        END IF;
    END obter_acesso;

    PROCEDURE salvar_papel(
        p_cd_perfil IN NUMBER,
        p_papel     IN CHAR,
        p_usuario   IN VARCHAR2
    ) IS
        v_papel       CHAR(1) := UPPER(TRIM(p_papel));
        v_descricao   perfil.ds_perfil%TYPE;
        v_papel_atual CHAR(1);
    BEGIN
        IF p_cd_perfil IS NULL THEN
            RAISE_APPLICATION_ERROR(-20021, 'Informe o perfil do Tasy.');
        END IF;

        IF v_papel IS NULL OR v_papel NOT IN ('G', 'E', 'M') THEN
            RAISE_APPLICATION_ERROR(-20022, 'O papel deve ser Gestão, Enfermagem ou Médica.');
        END IF;

        LOCK TABLE interface_perfil_auditoria_config IN EXCLUSIVE MODE;

        BEGIN
            SELECT p.ds_perfil
              INTO v_descricao
              FROM perfil p
             WHERE p.cd_perfil = p_cd_perfil
               AND p.ie_situacao = 'A'
               AND EXISTS (
                   SELECT 1
                     FROM funcao_perfil fp
                    WHERE fp.cd_perfil = p.cd_perfil
                      AND fp.cd_funcao = 1284
                      AND fp.ie_html5 = 'S'
               );
        EXCEPTION
            WHEN NO_DATA_FOUND THEN
                RAISE_APPLICATION_ERROR(-20023, 'Perfil ativo e elegível não encontrado no catálogo do Tasy.');
        END;

        SELECT MAX(ie_papel)
          INTO v_papel_atual
          FROM interface_perfil_auditoria_config
         WHERE cd_perfil = p_cd_perfil
           AND ie_situacao = 'A';

        IF v_papel_atual = 'G'
           AND v_papel <> 'G'
           AND contar_gestores_elegiveis(p_cd_perfil) = 0
        THEN
            RAISE_APPLICATION_ERROR(-20024, 'Não é possível remover o último perfil Gestão elegível.');
        END IF;

        MERGE INTO interface_perfil_auditoria_config destino
        USING (SELECT p_cd_perfil cd_perfil FROM dual) origem
           ON (destino.cd_perfil = origem.cd_perfil)
        WHEN MATCHED THEN
            UPDATE SET destino.ds_perfil = v_descricao,
                       destino.ie_papel = v_papel,
                       destino.ie_situacao = 'A',
                       destino.nm_usuario = p_usuario,
                       destino.dt_atualizacao = SYSDATE
        WHEN NOT MATCHED THEN
            INSERT (
                cd_perfil, ds_perfil, ie_papel, ie_situacao,
                nm_usuario, dt_criacao, dt_atualizacao
            )
            VALUES (
                p_cd_perfil, v_descricao, v_papel, 'A',
                p_usuario, SYSDATE, SYSDATE
            );
    END salvar_papel;

    PROCEDURE salvar_papeis(
        p_perfis_json IN CLOB,
        p_papel       IN CHAR,
        p_usuario     IN VARCHAR2,
        p_total       OUT NUMBER
    ) IS
        v_papel  CHAR(1) := UPPER(TRIM(p_papel));
        v_total  NUMBER;
        v_unicos NUMBER;
    BEGIN
        SAVEPOINT salvar_papeis_inicio;
        p_total := 0;

        IF v_papel IS NULL OR v_papel NOT IN ('G', 'E', 'M') THEN
            RAISE_APPLICATION_ERROR(-20022, 'O papel deve ser Gestão, Enfermagem ou Médica.');
        END IF;

        BEGIN
            SELECT COUNT(*), COUNT(DISTINCT perfis.cd_perfil)
              INTO v_total, v_unicos
              FROM JSON_TABLE(
                       p_perfis_json,
                       '$[*]' COLUMNS (
                           cd_perfil NUMBER PATH '$' ERROR ON ERROR
                       )
                   ) perfis;
        EXCEPTION
            WHEN OTHERS THEN
                RAISE_APPLICATION_ERROR(-20027, 'A lista de perfis informada é inválida.');
        END;

        IF v_total = 0 OR v_total <> v_unicos THEN
            RAISE_APPLICATION_ERROR(-20027, 'Informe uma lista não vazia de perfis sem duplicidades.');
        END IF;

        FOR perfil IN (
            SELECT perfis.cd_perfil
              FROM JSON_TABLE(
                       p_perfis_json,
                       '$[*]' COLUMNS (
                           posicao   FOR ORDINALITY,
                           cd_perfil NUMBER PATH '$' ERROR ON ERROR
                       )
                   ) perfis
             ORDER BY perfis.posicao
        ) LOOP
            salvar_papel(perfil.cd_perfil, v_papel, p_usuario);
            p_total := p_total + 1;
        END LOOP;
    EXCEPTION
        WHEN OTHERS THEN
            ROLLBACK TO salvar_papeis_inicio;
            RAISE;
    END salvar_papeis;

    PROCEDURE inativar_papel(
        p_cd_perfil IN NUMBER,
        p_usuario   IN VARCHAR2
    ) IS
        v_papel CHAR(1);
    BEGIN
        LOCK TABLE interface_perfil_auditoria_config IN EXCLUSIVE MODE;

        SELECT ie_papel
          INTO v_papel
          FROM interface_perfil_auditoria_config
         WHERE cd_perfil = p_cd_perfil
           AND ie_situacao = 'A';

        IF v_papel = 'G' AND contar_gestores_elegiveis(p_cd_perfil) = 0
           AND perfil_elegivel(p_cd_perfil)
        THEN
            RAISE_APPLICATION_ERROR(-20024, 'Não é possível inativar o último perfil Gestão elegível.');
        END IF;

        UPDATE interface_perfil_auditoria_config
           SET ie_situacao = 'I',
               nm_usuario = p_usuario,
               dt_atualizacao = SYSDATE
         WHERE cd_perfil = p_cd_perfil;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(-20025, 'Configuração ativa do perfil não encontrada.');
    END inativar_papel;

    PROCEDURE excluir_papel(
        p_cd_perfil IN NUMBER
    ) IS
        v_papel CHAR(1);
    BEGIN
        LOCK TABLE interface_perfil_auditoria_config IN EXCLUSIVE MODE;

        SELECT ie_papel
          INTO v_papel
          FROM interface_perfil_auditoria_config
         WHERE cd_perfil = p_cd_perfil;

        IF v_papel = 'G' AND contar_gestores_elegiveis(p_cd_perfil) = 0
           AND perfil_elegivel(p_cd_perfil)
        THEN
            RAISE_APPLICATION_ERROR(-20024, 'Não é possível excluir o último perfil Gestão elegível.');
        END IF;

        DELETE FROM interface_perfil_auditoria_config
         WHERE cd_perfil = p_cd_perfil;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(-20026, 'Configuração do perfil não encontrada.');
    END excluir_papel;
END interface_cadastro_perfil_auditoria_pck;
/
