/* Cadastro de papéis de auditoria por usuário elegível no Tasy. */
CREATE OR REPLACE PACKAGE interface_cadastro_usuario_auditoria_pck AS
    PROCEDURE obter_catalogo(
        p_busca  IN VARCHAR2,
        p_cursor OUT SYS_REFCURSOR
    );

    PROCEDURE obter_papel_usuario(
        p_nm_usuario IN VARCHAR2,
        p_ie_papel   OUT VARCHAR2
    );

    PROCEDURE obter_acesso(
        p_nm_usuario  IN VARCHAR2,
        p_modo_aberto OUT VARCHAR2,
        p_pode_acessar OUT VARCHAR2
    );

    PROCEDURE salvar_papeis(
        p_usuarios_json IN CLOB,
        p_papel         IN CHAR,
        p_nm_usuario    IN VARCHAR2,
        p_total         OUT NUMBER
    );

    PROCEDURE excluir_papeis(
        p_usuarios_json IN CLOB,
        p_total         OUT NUMBER
    );
END interface_cadastro_usuario_auditoria_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_cadastro_usuario_auditoria_pck AS
    FUNCTION usuario_elegivel(p_nm_usuario IN VARCHAR2) RETURN BOOLEAN IS
        v_total NUMBER;
    BEGIN
        SELECT COUNT(*)
          INTO v_total
          FROM interface_usuario_auditoria_elegivel_v
         WHERE nm_usuario = UPPER(TRIM(p_nm_usuario));

        RETURN v_total > 0;
    END usuario_elegivel;

    FUNCTION usuario_tem_grupo(p_nm_usuario IN VARCHAR2) RETURN BOOLEAN IS
        v_total NUMBER;
    BEGIN
        SELECT COUNT(*)
          INTO v_total
          FROM pls_membro_grupo_aud membro
          JOIN pls_grupo_auditor grupo
            ON grupo.nr_sequencia = membro.nr_seq_grupo
           AND grupo.ie_situacao = 'A'
         WHERE UPPER(TRIM(membro.nm_usuario_exec)) = UPPER(TRIM(p_nm_usuario))
           AND NVL(membro.ie_situacao, 'A') = 'A';

        RETURN v_total > 0;
    END usuario_tem_grupo;

    FUNCTION usuario_pode_configurar(p_nm_usuario IN VARCHAR2) RETURN BOOLEAN IS
    BEGIN
        RETURN usuario_elegivel(p_nm_usuario) OR usuario_tem_grupo(p_nm_usuario);
    END usuario_pode_configurar;

    FUNCTION contar_gestores_elegiveis(
        p_excluir_usuario IN VARCHAR2 DEFAULT NULL
    ) RETURN NUMBER IS
        v_total_usuarios NUMBER;
        v_total_perfis   NUMBER;
    BEGIN
        SELECT COUNT(*)
          INTO v_total_usuarios
          FROM interface_usuario_auditoria_config c
         WHERE c.ie_papel = 'G'
           AND (p_excluir_usuario IS NULL OR c.nm_usuario <> UPPER(TRIM(p_excluir_usuario)))
           AND EXISTS (
               SELECT 1
                 FROM interface_usuario_auditoria_elegivel_v elegivel
                WHERE elegivel.nm_usuario = c.nm_usuario
           );

        SELECT COUNT(*)
          INTO v_total_perfis
          FROM interface_perfil_auditoria_config configuracao
          JOIN perfil perfil
            ON perfil.cd_perfil = configuracao.cd_perfil
           AND perfil.ie_situacao = 'A'
         WHERE configuracao.ie_papel = 'G'
           AND configuracao.ie_situacao = 'A'
           AND EXISTS (
               SELECT 1
                 FROM funcao_perfil funcao_perfil
                WHERE funcao_perfil.cd_perfil = perfil.cd_perfil
                  AND funcao_perfil.cd_funcao = 1284
                  AND funcao_perfil.ie_html5 = 'S'
           )
           AND EXISTS (
               SELECT 1
                 FROM usuario_perfil usuario_perfil
                 JOIN interface_usuario_auditoria_elegivel_v elegivel
                   ON elegivel.nm_usuario = UPPER(TRIM(usuario_perfil.nm_usuario))
                WHERE usuario_perfil.cd_perfil = perfil.cd_perfil
                  AND NOT EXISTS (
                      SELECT 1
                        FROM interface_usuario_auditoria_config usuario_config
                       WHERE usuario_config.nm_usuario = elegivel.nm_usuario
                  )
           );

        RETURN v_total_usuarios + v_total_perfis;
    END contar_gestores_elegiveis;

    PROCEDURE salvar_papel(
        p_nm_usuario      IN VARCHAR2,
        p_papel           IN CHAR,
        p_nm_atualizacao  IN VARCHAR2
    ) IS
        v_usuario VARCHAR2(100) := UPPER(TRIM(p_nm_usuario));
        v_papel   CHAR(1) := UPPER(TRIM(p_papel));
        v_papel_atual CHAR(1);
    BEGIN
        IF v_usuario IS NULL OR p_nm_atualizacao IS NULL THEN
            RAISE_APPLICATION_ERROR(-20041, 'Informe o usuário e quem está efetuando a alteração.');
        END IF;

        IF v_papel IS NULL OR v_papel NOT IN ('G', 'E', 'M', 'V') THEN
            RAISE_APPLICATION_ERROR(-20042, 'O papel deve ser Gestão, Enfermagem, Médica ou Visualização.');
        END IF;

        IF NOT usuario_pode_configurar(v_usuario) THEN
            RAISE_APPLICATION_ERROR(-20043, 'Usuário não encontrado entre os elegíveis da função 1284 ou dos grupos de auditoria.');
        END IF;

        IF v_papel = 'V'
           AND (NOT usuario_elegivel(v_usuario) OR usuario_tem_grupo(v_usuario))
        THEN
            RAISE_APPLICATION_ERROR(-20047, 'Visualização é permitida somente para usuários com a função 1284 liberada e sem grupo de auditoria.');
        END IF;

        IF v_papel IN ('E', 'M') AND NOT usuario_tem_grupo(v_usuario) THEN
            RAISE_APPLICATION_ERROR(-20048, 'Enfermagem e Médica só podem ser atribuídos a usuários vinculados a um grupo de auditoria.');
        END IF;

        SELECT MAX(ie_papel)
          INTO v_papel_atual
          FROM interface_usuario_auditoria_config
         WHERE nm_usuario = v_usuario;

        IF v_papel_atual = 'G'
           AND v_papel <> 'G'
           AND contar_gestores_elegiveis(v_usuario) = 0
           AND usuario_elegivel(v_usuario)
        THEN
            RAISE_APPLICATION_ERROR(-20044, 'Não é possível remover o último usuário Gestão elegível.');
        END IF;

        MERGE INTO interface_usuario_auditoria_config destino
        USING (
            SELECT v_usuario nm_usuario,
                   v_papel ie_papel,
                   UPPER(TRIM(p_nm_atualizacao)) nm_usuario_atualizacao
              FROM dual
        ) origem
           ON (destino.nm_usuario = origem.nm_usuario)
        WHEN MATCHED THEN UPDATE SET
            destino.ie_papel = origem.ie_papel,
            destino.nm_usuario_atualizacao = origem.nm_usuario_atualizacao,
            destino.dt_atualizacao = SYSDATE
        WHEN NOT MATCHED THEN INSERT (
            nm_usuario, ie_papel, nm_usuario_atualizacao, dt_criacao, dt_atualizacao
        ) VALUES (
            origem.nm_usuario, origem.ie_papel, origem.nm_usuario_atualizacao,
            SYSDATE, SYSDATE
        );
    END salvar_papel;

    PROCEDURE excluir_papel(p_nm_usuario IN VARCHAR2) IS
        v_usuario VARCHAR2(100) := UPPER(TRIM(p_nm_usuario));
        v_papel CHAR(1);
    BEGIN
        LOCK TABLE interface_usuario_auditoria_config IN EXCLUSIVE MODE;

        SELECT ie_papel
          INTO v_papel
          FROM interface_usuario_auditoria_config
         WHERE nm_usuario = v_usuario;

        IF v_papel = 'G'
           AND contar_gestores_elegiveis(v_usuario) = 0
           AND usuario_elegivel(v_usuario)
        THEN
            RAISE_APPLICATION_ERROR(-20044, 'Não é possível remover o último usuário Gestão elegível.');
        END IF;

        DELETE FROM interface_usuario_auditoria_config
         WHERE nm_usuario = v_usuario;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(-20045, 'Configuração do usuário não encontrada.');
    END excluir_papel;

    PROCEDURE obter_catalogo(
        p_busca  IN VARCHAR2,
        p_cursor OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_cursor FOR
        WITH usuarios_por_funcao AS (
            SELECT usuario.nm_usuario,
                   usuario.ds_usuario,
                   'S' ie_funcao,
                   CASE WHEN EXISTS (
                       SELECT 1
                         FROM pls_membro_grupo_aud membro
                         JOIN pls_grupo_auditor grupo
                           ON grupo.nr_sequencia = membro.nr_seq_grupo
                          AND grupo.ie_situacao = 'A'
                        WHERE UPPER(TRIM(membro.nm_usuario_exec)) = usuario.nm_usuario
                          AND NVL(membro.ie_situacao, 'A') = 'A'
                   ) THEN 'S' ELSE 'N' END ie_grupo
              FROM interface_usuario_auditoria_elegivel_v usuario
        ),
        usuarios_somente_grupo AS (
            SELECT UPPER(TRIM(membro.nm_usuario_exec)) nm_usuario,
                   SUBSTR(obter_nome_usuario(membro.nm_usuario_exec), 1, 255) ds_usuario,
                   'N' ie_funcao,
                   'S' ie_grupo
              FROM pls_membro_grupo_aud membro
              JOIN pls_grupo_auditor grupo
                ON grupo.nr_sequencia = membro.nr_seq_grupo
               AND grupo.ie_situacao = 'A'
             WHERE NVL(membro.ie_situacao, 'A') = 'A'
               AND membro.nm_usuario_exec IS NOT NULL
               AND NOT EXISTS (
                   SELECT 1
                     FROM interface_usuario_auditoria_elegivel_v elegivel
                    WHERE elegivel.nm_usuario = UPPER(TRIM(membro.nm_usuario_exec))
               )
             GROUP BY UPPER(TRIM(membro.nm_usuario_exec)),
                      SUBSTR(obter_nome_usuario(membro.nm_usuario_exec), 1, 255)
        ),
        usuarios_diretorio AS (
            SELECT * FROM usuarios_por_funcao
            UNION ALL
            SELECT * FROM usuarios_somente_grupo
        )
            SELECT COALESCE(diretorio.nm_usuario, configuracao.nm_usuario) nm_usuario,
                   COALESCE(
                       diretorio.ds_usuario,
                       SUBSTR(obter_nome_usuario(configuracao.nm_usuario), 1, 255),
                       configuracao.nm_usuario
                   ) ds_usuario,
                   NVL(configuracao.ie_papel,
                       CASE WHEN diretorio.ie_funcao = 'S' AND diretorio.ie_grupo = 'N'
                            THEN 'V' END) ie_papel,
                   CASE NVL(configuracao.ie_papel,
                            CASE WHEN diretorio.ie_funcao = 'S' AND diretorio.ie_grupo = 'N'
                                 THEN 'V' END)
                       WHEN 'G' THEN 'Gestão'
                       WHEN 'E' THEN 'Enfermagem'
                       WHEN 'M' THEN 'Médica'
                       WHEN 'V' THEN 'Visualização'
                   END ds_papel,
                   NVL(diretorio.ie_funcao, 'N') ie_funcao,
                   NVL(diretorio.ie_grupo, 'N') ie_grupo,
                   CASE WHEN configuracao.nm_usuario IS NULL THEN 'N' ELSE 'S' END ie_configurado
              FROM usuarios_diretorio diretorio
              FULL OUTER JOIN interface_usuario_auditoria_config configuracao
                ON configuracao.nm_usuario = diretorio.nm_usuario
             WHERE p_busca IS NULL
                OR UPPER(COALESCE(diretorio.nm_usuario, configuracao.nm_usuario))
                   LIKE '%' || UPPER(TRIM(p_busca)) || '%'
                OR UPPER(COALESCE(diretorio.ds_usuario, configuracao.nm_usuario))
                   LIKE '%' || UPPER(TRIM(p_busca)) || '%'
             ORDER BY COALESCE(diretorio.ds_usuario, configuracao.nm_usuario),
                      COALESCE(diretorio.nm_usuario, configuracao.nm_usuario);
    END obter_catalogo;

    PROCEDURE obter_papel_usuario(
        p_nm_usuario IN VARCHAR2,
        p_ie_papel   OUT VARCHAR2
    ) IS
    BEGIN
        SELECT MAX(configuracao.ie_papel)
          INTO p_ie_papel
          FROM interface_usuario_auditoria_config configuracao
         WHERE configuracao.nm_usuario = UPPER(TRIM(p_nm_usuario));

        IF p_ie_papel IS NULL
           AND usuario_elegivel(p_nm_usuario)
           AND NOT usuario_tem_grupo(p_nm_usuario)
        THEN
            p_ie_papel := 'V';
        END IF;
    END obter_papel_usuario;

    PROCEDURE obter_acesso(
        p_nm_usuario  IN VARCHAR2,
        p_modo_aberto OUT VARCHAR2,
        p_pode_acessar OUT VARCHAR2
    ) IS
        v_gestores NUMBER;
        v_papel    VARCHAR2(1);
    BEGIN
        v_gestores := contar_gestores_elegiveis;

        p_modo_aberto := CASE
            WHEN v_gestores = 0 THEN 'S'
            ELSE 'N'
        END;
        p_pode_acessar := 'N';

        IF p_modo_aberto = 'S' THEN
            p_pode_acessar := 'S';
            RETURN;
        END IF;

        IF p_nm_usuario IS NULL OR NOT usuario_elegivel(p_nm_usuario) THEN
            RETURN;
        END IF;

        SELECT MAX(ie_papel)
          INTO v_papel
          FROM interface_usuario_auditoria_config
         WHERE nm_usuario = UPPER(TRIM(p_nm_usuario));

        IF v_papel = 'G' THEN
            p_pode_acessar := 'S';
        END IF;
    END obter_acesso;

    PROCEDURE salvar_papeis(
        p_usuarios_json IN CLOB,
        p_papel         IN CHAR,
        p_nm_usuario    IN VARCHAR2,
        p_total         OUT NUMBER
    ) IS
        v_total NUMBER;
        v_unicos NUMBER;
    BEGIN
        SAVEPOINT salvar_papeis_inicio;
        p_total := 0;
        LOCK TABLE interface_usuario_auditoria_config IN EXCLUSIVE MODE;

        IF UPPER(TRIM(p_papel)) NOT IN ('G', 'E', 'M', 'V') THEN
            RAISE_APPLICATION_ERROR(-20042, 'O papel deve ser Gestão, Enfermagem, Médica ou Visualização.');
        END IF;

        SELECT COUNT(*), COUNT(DISTINCT UPPER(TRIM(usuarios.nm_usuario)))
          INTO v_total, v_unicos
          FROM JSON_TABLE(
                   p_usuarios_json,
                   '$[*]' COLUMNS (nm_usuario VARCHAR2(100) PATH '$' ERROR ON ERROR)
               ) usuarios;

        IF v_total = 0 OR v_total <> v_unicos THEN
            RAISE_APPLICATION_ERROR(-20046, 'Informe uma lista não vazia de usuários sem duplicidades.');
        END IF;

        FOR usuario IN (
            SELECT usuarios.nm_usuario
              FROM JSON_TABLE(
                       p_usuarios_json,
                       '$[*]' COLUMNS (
                           posicao FOR ORDINALITY,
                           nm_usuario VARCHAR2(100) PATH '$' ERROR ON ERROR
                       )
                   ) usuarios
             ORDER BY usuarios.posicao
        ) LOOP
            salvar_papel(usuario.nm_usuario, p_papel, p_nm_usuario);
            p_total := p_total + 1;
        END LOOP;
    EXCEPTION
        WHEN OTHERS THEN
            ROLLBACK TO salvar_papeis_inicio;
            RAISE;
    END salvar_papeis;

    PROCEDURE excluir_papeis(
        p_usuarios_json IN CLOB,
        p_total         OUT NUMBER
    ) IS
        v_total NUMBER;
        v_unicos NUMBER;
    BEGIN
        SAVEPOINT excluir_papeis_inicio;
        p_total := 0;
        LOCK TABLE interface_usuario_auditoria_config IN EXCLUSIVE MODE;

        SELECT COUNT(*), COUNT(DISTINCT UPPER(TRIM(usuarios.nm_usuario)))
          INTO v_total, v_unicos
          FROM JSON_TABLE(
                   p_usuarios_json,
                   '$[*]' COLUMNS (nm_usuario VARCHAR2(100) PATH '$' ERROR ON ERROR)
               ) usuarios;

        IF v_total = 0 OR v_total <> v_unicos THEN
            RAISE_APPLICATION_ERROR(-20046, 'Informe uma lista não vazia de usuários sem duplicidades.');
        END IF;

        FOR usuario IN (
            SELECT usuarios.nm_usuario
              FROM JSON_TABLE(
                       p_usuarios_json,
                       '$[*]' COLUMNS (
                           posicao FOR ORDINALITY,
                           nm_usuario VARCHAR2(100) PATH '$' ERROR ON ERROR
                       )
                   ) usuarios
             ORDER BY usuarios.posicao
        ) LOOP
            excluir_papel(usuario.nm_usuario);
            p_total := p_total + 1;
        END LOOP;
    EXCEPTION
        WHEN OTHERS THEN
            ROLLBACK TO excluir_papeis_inicio;
            RAISE;
    END excluir_papeis;
END interface_cadastro_usuario_auditoria_pck;
/
