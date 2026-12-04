/* Consulta perfis elegíveis do usuário e persiste seu último perfil na interface. */
CREATE OR REPLACE PACKAGE interface_perfil_sessao_pck AS
    PROCEDURE obter_perfis_usuario(
        p_usuario IN VARCHAR2,
        p_cursor  OUT SYS_REFCURSOR
    );

    PROCEDURE resolver_perfil_login(
        p_usuario         IN VARCHAR2,
        p_perfil_inicial  IN NUMBER,
        p_perfil_efetivo  OUT NUMBER,
        p_descricao       OUT VARCHAR2
    );

    PROCEDURE salvar_ultimo_perfil(
        p_usuario IN VARCHAR2,
        p_perfil  IN NUMBER
    );
END interface_perfil_sessao_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_perfil_sessao_pck AS
    FUNCTION usuario_visualizacao(p_usuario IN VARCHAR2) RETURN BOOLEAN IS
        v_total NUMBER;
    BEGIN
        SELECT COUNT(*)
          INTO v_total
          FROM interface_usuario_auditoria_elegivel_v usuario
         WHERE usuario.nm_usuario = UPPER(TRIM(p_usuario))
           AND NOT EXISTS (
               SELECT 1
                 FROM pls_membro_grupo_aud membro
                 JOIN pls_grupo_auditor grupo
                   ON grupo.nr_sequencia = membro.nr_seq_grupo
                  AND grupo.ie_situacao = 'A'
                WHERE UPPER(TRIM(membro.nm_usuario_exec)) = usuario.nm_usuario
                  AND NVL(membro.ie_situacao, 'A') = 'A'
           );

        RETURN v_total > 0;
    END usuario_visualizacao;

    FUNCTION perfil_disponivel(
        p_usuario IN VARCHAR2,
        p_perfil  IN NUMBER
    ) RETURN BOOLEAN IS
        v_total NUMBER;
        v_usuario_visualizacao NUMBER(1);
    BEGIN
        IF p_usuario IS NULL OR p_perfil IS NULL THEN
            RETURN FALSE;
        END IF;

        IF usuario_visualizacao(p_usuario) THEN
            v_usuario_visualizacao := 1;
        ELSE
            v_usuario_visualizacao := 0;
        END IF;

        SELECT COUNT(*)
          INTO v_total
          FROM perfil p
         WHERE p.cd_perfil = p_perfil
           AND p.ie_situacao = 'A'
           AND EXISTS (
               SELECT 1
                 FROM usuario u
                WHERE UPPER(TRIM(u.nm_usuario)) = UPPER(TRIM(p_usuario))
                  AND u.ie_situacao = 'A'
           )
           AND EXISTS (
               SELECT 1
                 FROM usuario_perfil up
                WHERE up.cd_perfil = p.cd_perfil
                  AND UPPER(TRIM(up.nm_usuario)) = UPPER(TRIM(p_usuario))
           )
           AND EXISTS (
               SELECT 1
                 FROM funcao_perfil fp
                WHERE fp.cd_perfil = p.cd_perfil
                  AND fp.cd_funcao = 1284
                  AND fp.ie_html5 = 'S'
           )
           AND (
               EXISTS (
                   SELECT 1
                     FROM interface_perfil_auditoria_config c
                    WHERE c.cd_perfil = p.cd_perfil
                      AND c.ie_situacao = 'A'
               )
               OR EXISTS (
                   SELECT 1
                     FROM interface_usuario_auditoria_config uc
                     JOIN interface_usuario_auditoria_elegivel_v ue
                       ON ue.nm_usuario = uc.nm_usuario
                    WHERE uc.nm_usuario = UPPER(TRIM(p_usuario))
               )
               OR v_usuario_visualizacao = 1
           );

        RETURN v_total > 0;
    END perfil_disponivel;

    PROCEDURE obter_perfis_usuario(
        p_usuario IN VARCHAR2,
        p_cursor  OUT SYS_REFCURSOR
    ) IS
        v_usuario_visualizacao NUMBER(1);
    BEGIN
        IF usuario_visualizacao(p_usuario) THEN
            v_usuario_visualizacao := 1;
        ELSE
            v_usuario_visualizacao := 0;
        END IF;

        OPEN p_cursor FOR
            SELECT p.cd_perfil,
                   p.ds_perfil,
                   COALESCE(
                       usuario_config.ie_papel,
                       CASE WHEN v_usuario_visualizacao = 1 THEN 'V' END,
                       c.ie_papel
                   ) ie_papel,
                   CASE COALESCE(
                       usuario_config.ie_papel,
                       CASE WHEN v_usuario_visualizacao = 1 THEN 'V' END,
                       c.ie_papel
                   )
                       WHEN 'G' THEN 'Gestão'
                       WHEN 'E' THEN 'Enfermagem'
                       WHEN 'M' THEN 'Médica'
                       WHEN 'V' THEN 'Visualização'
                   END ds_papel
              FROM perfil p
              LEFT JOIN interface_perfil_auditoria_config c
                ON c.cd_perfil = p.cd_perfil
               AND c.ie_situacao = 'A'
              LEFT JOIN interface_usuario_auditoria_config usuario_config
                ON usuario_config.nm_usuario = UPPER(TRIM(p_usuario))
             WHERE p.ie_situacao = 'A'
               AND EXISTS (
                   SELECT 1
                     FROM usuario u
                    WHERE UPPER(TRIM(u.nm_usuario)) = UPPER(TRIM(p_usuario))
                      AND u.ie_situacao = 'A'
               )
               AND EXISTS (
                   SELECT 1
                     FROM usuario_perfil up
                    WHERE up.cd_perfil = p.cd_perfil
                      AND UPPER(TRIM(up.nm_usuario)) = UPPER(TRIM(p_usuario))
               )
               AND EXISTS (
                   SELECT 1
                     FROM funcao_perfil fp
                    WHERE fp.cd_perfil = p.cd_perfil
                      AND fp.cd_funcao = 1284
                      AND fp.ie_html5 = 'S'
               )
               AND (
                   c.cd_perfil IS NOT NULL
                   OR EXISTS (
                       SELECT 1
                         FROM interface_usuario_auditoria_config uc
                         JOIN interface_usuario_auditoria_elegivel_v ue
                           ON ue.nm_usuario = uc.nm_usuario
                        WHERE uc.nm_usuario = UPPER(TRIM(p_usuario))
                   )
                   OR v_usuario_visualizacao = 1
               )
             ORDER BY p.ds_perfil, p.cd_perfil;
    END obter_perfis_usuario;

    PROCEDURE resolver_perfil_login(
        p_usuario         IN VARCHAR2,
        p_perfil_inicial  IN NUMBER,
        p_perfil_efetivo  OUT NUMBER,
        p_descricao       OUT VARCHAR2
    ) IS
        v_ultimo_perfil NUMBER;
    BEGIN
        p_perfil_efetivo := p_perfil_inicial;

        BEGIN
            SELECT cd_perfil
              INTO v_ultimo_perfil
              FROM interface_ultimo_perfil_auditoria
             WHERE UPPER(TRIM(nm_usuario)) = UPPER(TRIM(p_usuario));

            IF perfil_disponivel(p_usuario, v_ultimo_perfil) THEN
                p_perfil_efetivo := v_ultimo_perfil;
            END IF;
        EXCEPTION
            WHEN NO_DATA_FOUND THEN
                NULL;
        END;

        IF p_perfil_efetivo IS NULL
           OR NOT perfil_disponivel(p_usuario, p_perfil_efetivo)
        THEN
            p_perfil_efetivo := NULL;
            FOR perfil IN (
                SELECT cd_perfil
                  FROM perfil
                 WHERE ie_situacao = 'A'
                 ORDER BY ds_perfil, cd_perfil
            ) LOOP
                IF perfil_disponivel(p_usuario, perfil.cd_perfil) THEN
                    p_perfil_efetivo := perfil.cd_perfil;
                    EXIT;
                END IF;
            END LOOP;
        END IF;

        IF p_perfil_efetivo IS NULL THEN
            p_descricao := NULL;
        ELSE
            SELECT obter_desc_perfil(p_perfil_efetivo)
              INTO p_descricao
              FROM dual;
        END IF;
    END resolver_perfil_login;

    PROCEDURE salvar_ultimo_perfil(
        p_usuario IN VARCHAR2,
        p_perfil  IN NUMBER
    ) IS
    BEGIN
        IF NOT perfil_disponivel(p_usuario, p_perfil) THEN
            RAISE_APPLICATION_ERROR(
                -20051,
                'Perfil indisponível para este usuário na aplicação de auditoria.'
            );
        END IF;

        MERGE INTO interface_ultimo_perfil_auditoria destino
        USING (
            SELECT UPPER(TRIM(p_usuario)) nm_usuario, p_perfil cd_perfil
              FROM dual
        ) origem
           ON (UPPER(TRIM(destino.nm_usuario)) = origem.nm_usuario)
        WHEN MATCHED THEN
            UPDATE SET destino.cd_perfil = origem.cd_perfil,
                       destino.dt_atualizacao = SYSDATE
        WHEN NOT MATCHED THEN
            INSERT (nm_usuario, cd_perfil, dt_atualizacao)
            VALUES (origem.nm_usuario, origem.cd_perfil, SYSDATE);
    END salvar_ultimo_perfil;
END interface_perfil_sessao_pck;
/
