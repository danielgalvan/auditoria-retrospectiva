/* Configuração dos usuários da equipe disponíveis no relatório de intercâmbio. */
CREATE OR REPLACE PACKAGE interface_cadastro_medico_intercambio_pck AS
    PROCEDURE obter_catalogo(p_cursor OUT SYS_REFCURSOR);
    PROCEDURE obter_vinculos(p_cursor OUT SYS_REFCURSOR);
    PROCEDURE obter_medico_par_usuario(
        p_nm_usuario_exec IN VARCHAR2,
        p_cursor           OUT SYS_REFCURSOR
    );
    PROCEDURE salvar_medico(
        p_nr_seq_membro_grupo IN NUMBER,
        p_ie_ativo            IN VARCHAR2,
        p_nm_usuario          IN VARCHAR2
    );
    PROCEDURE salvar_papel(
        p_nr_seq_membro_grupo IN NUMBER,
        p_ie_papel            IN VARCHAR2,
        p_nm_usuario          IN VARCHAR2
    );
    PROCEDURE salvar_vinculo(
        p_nr_seq_enfermeiro IN NUMBER,
        p_nr_seq_medico     IN NUMBER,
        p_ie_ativo          IN VARCHAR2,
        p_nm_usuario        IN VARCHAR2
    );
END interface_cadastro_medico_intercambio_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_cadastro_medico_intercambio_pck AS
    PROCEDURE obter_catalogo(p_cursor OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN p_cursor FOR
            WITH membros_configurados AS (
                SELECT SUBSTR(obter_nome_usuario(membro.nm_usuario_exec), 1, 80) ds,
                       membro.nm_usuario_exec,
                       membro.nr_sequencia cd,
                       membro.ie_situacao,
                       grupo_config.ie_papel
                  FROM pls_membro_grupo_aud membro
                  JOIN pls_grupo_auditor grupo
                    ON grupo.nr_sequencia = membro.nr_seq_grupo
                   AND grupo.ie_situacao = 'A'
                  JOIN pls_classif_grupo_auditor classificacao_core
                    ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
                   AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
                   AND classificacao_core.ie_situacao = 'A'
                  JOIN interface_classificacao_grupo_auditor classificacao
                    ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
                   AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
                   AND classificacao.ie_situacao = 'A'
                  JOIN interface_grupo_auditor_config grupo_config
                    ON grupo_config.nr_seq_grupo_auditor = grupo.nr_sequencia
                   AND grupo_config.nr_seq_classificacao = grupo.nr_seq_classificacao
                   AND grupo_config.cd_estabelecimento = grupo.cd_estabelecimento
                   AND grupo_config.ie_situacao = 'A'
            ), medicos AS (
                SELECT membro.*,
                       ROW_NUMBER() OVER (
                           PARTITION BY membro.nm_usuario_exec
                           ORDER BY membro.cd
                       ) rn
                  FROM membros_configurados membro
            )
            SELECT medico.cd,
                   medico.ds,
                   medico.nm_usuario_exec,
                   medico.ie_situacao,
                   CASE NVL(configuracao.ie_papel, medico.ie_papel)
                       WHEN 'G' THEN 'Gestão'
                       WHEN 'E' THEN 'Enfermagem'
                       WHEN 'M' THEN 'Médica'
                   END ds_papel,
                   NVL(configuracao.ie_ativo, 'N') ie_ativo,
                   configuracao.nm_usuario,
                   configuracao.dt_atualizacao
              FROM medicos medico
              LEFT JOIN interface_medico_intercambio_config configuracao
                ON configuracao.nr_seq_membro_grupo = medico.cd
             WHERE medico.rn = 1
             ORDER BY medico.ds, medico.cd;
    END obter_catalogo;

    PROCEDURE salvar_medico(
        p_nr_seq_membro_grupo IN NUMBER,
        p_ie_ativo            IN VARCHAR2,
        p_nm_usuario          IN VARCHAR2
    ) IS
        v_ativo VARCHAR2(1) := UPPER(TRIM(p_ie_ativo));
        v_total NUMBER;
    BEGIN
        IF p_nr_seq_membro_grupo IS NULL OR p_nr_seq_membro_grupo <= 0
           OR TRIM(p_nm_usuario) IS NULL THEN
            RAISE_APPLICATION_ERROR(-20031, 'Informe o usuário e quem está efetuando a alteração.');
        END IF;

        IF v_ativo IS NULL OR v_ativo NOT IN ('S', 'N') THEN
            RAISE_APPLICATION_ERROR(-20032, 'Situação do usuário inválida.');
        END IF;

        SELECT COUNT(*)
          INTO v_total
          FROM (
                SELECT membro.nr_sequencia,
                     ROW_NUMBER() OVER (
                         PARTITION BY membro.nm_usuario_exec
                         ORDER BY membro.nr_sequencia
                     ) rn
                FROM pls_membro_grupo_aud membro
                JOIN pls_grupo_auditor grupo
                  ON grupo.nr_sequencia = membro.nr_seq_grupo
                 AND grupo.ie_situacao = 'A'
                JOIN pls_classif_grupo_auditor classificacao_core
                  ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
                 AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
                 AND classificacao_core.ie_situacao = 'A'
                JOIN interface_classificacao_grupo_auditor classificacao
                  ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
                 AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
                 AND classificacao.ie_situacao = 'A'
                JOIN interface_grupo_auditor_config grupo_config
                  ON grupo_config.nr_seq_grupo_auditor = grupo.nr_sequencia
                 AND grupo_config.nr_seq_classificacao = grupo.nr_seq_classificacao
                 AND grupo_config.cd_estabelecimento = grupo.cd_estabelecimento
                 AND grupo_config.ie_situacao = 'A'
          )
         WHERE nr_sequencia = p_nr_seq_membro_grupo
           AND rn = 1;

        IF v_total <> 1 THEN
            RAISE_APPLICATION_ERROR(-20033, 'Usuário não encontrado no catálogo do Tasy.');
        END IF;

        MERGE INTO interface_medico_intercambio_config configuracao
        USING (
            SELECT p_nr_seq_membro_grupo nr_seq_membro_grupo,
                   v_ativo ie_ativo,
                   TRIM(p_nm_usuario) nm_usuario
              FROM dual
        ) origem
           ON (configuracao.nr_seq_membro_grupo = origem.nr_seq_membro_grupo)
        WHEN MATCHED THEN UPDATE SET
            configuracao.ie_ativo = origem.ie_ativo,
            configuracao.nm_usuario = origem.nm_usuario,
            configuracao.dt_atualizacao = SYSDATE
        WHEN NOT MATCHED THEN INSERT (
            nr_seq_membro_grupo,
            ie_ativo,
            nm_usuario,
            dt_atualizacao
        ) VALUES (
            origem.nr_seq_membro_grupo,
            origem.ie_ativo,
            origem.nm_usuario,
            SYSDATE
        );
    END salvar_medico;

    PROCEDURE salvar_papel(
        p_nr_seq_membro_grupo IN NUMBER,
        p_ie_papel            IN VARCHAR2,
        p_nm_usuario          IN VARCHAR2
    ) IS
        v_papel VARCHAR2(1) := UPPER(TRIM(p_ie_papel));
        v_total NUMBER;
    BEGIN
        IF p_nr_seq_membro_grupo IS NULL OR p_nr_seq_membro_grupo <= 0
           OR TRIM(p_nm_usuario) IS NULL THEN
            RAISE_APPLICATION_ERROR(-20031, 'Informe o usuário e quem está efetuando a alteração.');
        END IF;

        IF v_papel IS NULL OR v_papel NOT IN ('G', 'E', 'M') THEN
            RAISE_APPLICATION_ERROR(-20034, 'Papel do usuário inválido.');
        END IF;

        SELECT COUNT(*)
          INTO v_total
          FROM (
                SELECT membro.nr_sequencia,
                       ROW_NUMBER() OVER (
                           PARTITION BY membro.nm_usuario_exec
                           ORDER BY membro.nr_sequencia
                       ) rn
                  FROM pls_membro_grupo_aud membro
                  JOIN pls_grupo_auditor grupo
                    ON grupo.nr_sequencia = membro.nr_seq_grupo
                   AND grupo.ie_situacao = 'A'
                  JOIN pls_classif_grupo_auditor classificacao_core
                    ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
                   AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
                   AND classificacao_core.ie_situacao = 'A'
                  JOIN interface_classificacao_grupo_auditor classificacao
                    ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
                   AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
                   AND classificacao.ie_situacao = 'A'
                  JOIN interface_grupo_auditor_config grupo_config
                    ON grupo_config.nr_seq_grupo_auditor = grupo.nr_sequencia
                   AND grupo_config.nr_seq_classificacao = grupo.nr_seq_classificacao
                   AND grupo_config.cd_estabelecimento = grupo.cd_estabelecimento
                   AND grupo_config.ie_situacao = 'A'
          )
         WHERE nr_sequencia = p_nr_seq_membro_grupo
           AND rn = 1;

        IF v_total <> 1 THEN
            RAISE_APPLICATION_ERROR(-20033, 'Usuário não encontrado no catálogo do Tasy.');
        END IF;

        MERGE INTO interface_medico_intercambio_config configuracao
        USING (
            SELECT p_nr_seq_membro_grupo nr_seq_membro_grupo,
                   v_papel ie_papel,
                   TRIM(p_nm_usuario) nm_usuario
              FROM dual
        ) origem
           ON (configuracao.nr_seq_membro_grupo = origem.nr_seq_membro_grupo)
        WHEN MATCHED THEN UPDATE SET
            configuracao.ie_papel = origem.ie_papel,
            configuracao.nm_usuario = origem.nm_usuario,
            configuracao.dt_atualizacao = SYSDATE
        WHEN NOT MATCHED THEN INSERT (
            nr_seq_membro_grupo,
            ie_ativo,
            ie_papel,
            nm_usuario,
            dt_atualizacao
        ) VALUES (
            origem.nr_seq_membro_grupo,
            'N',
            origem.ie_papel,
            origem.nm_usuario,
            SYSDATE
        );
    END salvar_papel;

    FUNCTION membro_tem_papel(
        p_nr_seq_membro IN NUMBER,
        p_ie_papel      IN VARCHAR2
    ) RETURN BOOLEAN IS
        v_total NUMBER;
    BEGIN
        SELECT COUNT(*)
          INTO v_total
          FROM (
                SELECT membro.nr_sequencia,
                       CASE NVL(configuracao.ie_papel, grupo_config.ie_papel)
                           WHEN 'G' THEN 'G'
                           WHEN 'E' THEN 'E'
                           WHEN 'M' THEN 'M'
                       END ie_papel,
                       ROW_NUMBER() OVER (
                           PARTITION BY membro.nm_usuario_exec
                           ORDER BY membro.nr_sequencia
                       ) rn
                  FROM pls_membro_grupo_aud membro
                  JOIN pls_grupo_auditor grupo
                    ON grupo.nr_sequencia = membro.nr_seq_grupo
                   AND grupo.ie_situacao = 'A'
                  JOIN pls_classif_grupo_auditor classificacao_core
                    ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
                   AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
                   AND classificacao_core.ie_situacao = 'A'
                  JOIN interface_classificacao_grupo_auditor classificacao
                    ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
                   AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
                   AND classificacao.ie_situacao = 'A'
                  JOIN interface_grupo_auditor_config grupo_config
                    ON grupo_config.nr_seq_grupo_auditor = grupo.nr_sequencia
                   AND grupo_config.nr_seq_classificacao = grupo.nr_seq_classificacao
                   AND grupo_config.cd_estabelecimento = grupo.cd_estabelecimento
                   AND grupo_config.ie_situacao = 'A'
                  LEFT JOIN interface_medico_intercambio_config configuracao
                    ON configuracao.nr_seq_membro_grupo = membro.nr_sequencia
          ) equipe
         WHERE equipe.nr_sequencia = p_nr_seq_membro
           AND equipe.ie_papel = p_ie_papel
           AND equipe.rn = 1;

        RETURN v_total = 1;
    END membro_tem_papel;

    PROCEDURE obter_vinculos(p_cursor OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN p_cursor FOR
            WITH membros_configurados AS (
                SELECT membro.nr_sequencia,
                       SUBSTR(obter_nome_usuario(membro.nm_usuario_exec), 1, 80) ds,
                       membro.nm_usuario_exec,
                       CASE NVL(configuracao.ie_papel, grupo_config.ie_papel)
                           WHEN 'G' THEN 'Gestão'
                           WHEN 'E' THEN 'Enfermagem'
                           WHEN 'M' THEN 'Médica'
                       END ds_papel
                  FROM pls_membro_grupo_aud membro
                  JOIN pls_grupo_auditor grupo
                    ON grupo.nr_sequencia = membro.nr_seq_grupo
                   AND grupo.ie_situacao = 'A'
                  JOIN pls_classif_grupo_auditor classificacao_core
                    ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
                   AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
                   AND classificacao_core.ie_situacao = 'A'
                  JOIN interface_classificacao_grupo_auditor classificacao
                    ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
                   AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
                   AND classificacao.ie_situacao = 'A'
                  JOIN interface_grupo_auditor_config grupo_config
                    ON grupo_config.nr_seq_grupo_auditor = grupo.nr_sequencia
                   AND grupo_config.nr_seq_classificacao = grupo.nr_seq_classificacao
                   AND grupo_config.cd_estabelecimento = grupo.cd_estabelecimento
                   AND grupo_config.ie_situacao = 'A'
                  LEFT JOIN interface_medico_intercambio_config configuracao
                    ON configuracao.nr_seq_membro_grupo = membro.nr_sequencia
            ), equipe AS (
                SELECT membro.*,
                       ROW_NUMBER() OVER (
                           PARTITION BY membro.nm_usuario_exec
                           ORDER BY membro.nr_sequencia
                       ) rn
                  FROM membros_configurados membro
            )
            SELECT enfermeiro.nr_sequencia,
                   vinculo.nr_seq_medico,
                   medico.ds,
                   medico.nm_usuario_exec,
                   NVL(vinculo.ie_ativo, 'N') ie_ativo
              FROM equipe enfermeiro
              LEFT JOIN interface_enfermeiro_medico_vinculo vinculo
                ON vinculo.nr_seq_enfermeiro = enfermeiro.nr_sequencia
              LEFT JOIN equipe medico
                ON medico.nr_sequencia = vinculo.nr_seq_medico
               AND medico.rn = 1
             WHERE enfermeiro.rn = 1
               AND enfermeiro.ds_papel = 'Enfermagem'
             ORDER BY enfermeiro.ds, enfermeiro.nr_sequencia;
    END obter_vinculos;

    PROCEDURE obter_medico_par_usuario(
        p_nm_usuario_exec IN VARCHAR2,
        p_cursor           OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_cursor FOR
            WITH membros_configurados AS (
                SELECT membro.nr_sequencia,
                       membro.nm_usuario_exec,
                       CASE NVL(configuracao.ie_papel, grupo_config.ie_papel)
                           WHEN 'G' THEN 'G'
                           WHEN 'E' THEN 'E'
                           WHEN 'M' THEN 'M'
                       END ie_papel,
                       ROW_NUMBER() OVER (
                           PARTITION BY membro.nm_usuario_exec
                           ORDER BY membro.nr_sequencia
                       ) rn
                  FROM pls_membro_grupo_aud membro
                  JOIN pls_grupo_auditor grupo
                    ON grupo.nr_sequencia = membro.nr_seq_grupo
                   AND grupo.ie_situacao = 'A'
                  JOIN pls_classif_grupo_auditor classificacao_core
                    ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
                   AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
                   AND classificacao_core.ie_situacao = 'A'
                  JOIN interface_classificacao_grupo_auditor classificacao
                    ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
                   AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
                   AND classificacao.ie_situacao = 'A'
                  JOIN interface_grupo_auditor_config grupo_config
                    ON grupo_config.nr_seq_grupo_auditor = grupo.nr_sequencia
                   AND grupo_config.nr_seq_classificacao = grupo.nr_seq_classificacao
                   AND grupo_config.cd_estabelecimento = grupo.cd_estabelecimento
                   AND grupo_config.ie_situacao = 'A'
                  LEFT JOIN interface_medico_intercambio_config configuracao
                    ON configuracao.nr_seq_membro_grupo = membro.nr_sequencia
            ), enfermeiro AS (
                SELECT membro.nr_sequencia
                  FROM membros_configurados membro
                 WHERE membro.rn = 1
                   AND membro.ie_papel = 'E'
                   AND UPPER(TRIM(membro.nm_usuario_exec)) =
                       UPPER(TRIM(p_nm_usuario_exec))
            )
            SELECT medico.nr_sequencia,
                   SUBSTR(obter_nome_usuario(medico.nm_usuario_exec), 1, 80) ds
              FROM enfermeiro
              JOIN interface_enfermeiro_medico_vinculo vinculo
                ON vinculo.nr_seq_enfermeiro = enfermeiro.nr_sequencia
               AND vinculo.ie_ativo = 'S'
              JOIN membros_configurados medico
                ON medico.nr_sequencia = vinculo.nr_seq_medico
               AND medico.rn = 1
               AND medico.ie_papel = 'M'
              JOIN interface_medico_intercambio_config configuracao_medico
                ON configuracao_medico.nr_seq_membro_grupo = medico.nr_sequencia
               AND configuracao_medico.ie_ativo = 'S';
    END obter_medico_par_usuario;

    PROCEDURE salvar_vinculo(
        p_nr_seq_enfermeiro IN NUMBER,
        p_nr_seq_medico     IN NUMBER,
        p_ie_ativo          IN VARCHAR2,
        p_nm_usuario        IN VARCHAR2
    ) IS
        v_ativo VARCHAR2(1) := UPPER(TRIM(p_ie_ativo));
    BEGIN
        IF p_nr_seq_enfermeiro IS NULL OR p_nr_seq_enfermeiro <= 0
           OR TRIM(p_nm_usuario) IS NULL THEN
            RAISE_APPLICATION_ERROR(-20031, 'Informe o enfermeiro e quem está efetuando a alteração.');
        END IF;

        IF v_ativo IS NULL OR v_ativo NOT IN ('S', 'N') THEN
            RAISE_APPLICATION_ERROR(-20032, 'Situação do vínculo inválida.');
        END IF;

        IF v_ativo = 'S' AND p_nr_seq_medico IS NULL THEN
            RAISE_APPLICATION_ERROR(-20037, 'Selecione um médico antes de habilitar o vínculo.');
        END IF;

        IF NOT membro_tem_papel(p_nr_seq_enfermeiro, 'E') THEN
            RAISE_APPLICATION_ERROR(-20035, 'O usuário informado não é um enfermeiro da equipe.');
        END IF;

        IF p_nr_seq_medico IS NOT NULL
           AND NOT membro_tem_papel(p_nr_seq_medico, 'M') THEN
            RAISE_APPLICATION_ERROR(-20036, 'O usuário selecionado não é um médico da equipe.');
        END IF;

        MERGE INTO interface_enfermeiro_medico_vinculo vinculo
        USING (
            SELECT p_nr_seq_enfermeiro nr_seq_enfermeiro,
                   p_nr_seq_medico nr_seq_medico,
                   v_ativo ie_ativo,
                   UPPER(TRIM(p_nm_usuario)) nm_usuario
              FROM dual
        ) origem
           ON (vinculo.nr_seq_enfermeiro = origem.nr_seq_enfermeiro)
        WHEN MATCHED THEN UPDATE SET
            vinculo.nr_seq_medico = origem.nr_seq_medico,
            vinculo.ie_ativo = origem.ie_ativo,
            vinculo.nm_usuario = origem.nm_usuario,
            vinculo.dt_atualizacao = SYSDATE
        WHEN NOT MATCHED THEN INSERT (
            nr_seq_enfermeiro,
            nr_seq_medico,
            ie_ativo,
            nm_usuario,
            dt_atualizacao
        ) VALUES (
            origem.nr_seq_enfermeiro,
            origem.nr_seq_medico,
            origem.ie_ativo,
            origem.nm_usuario,
            SYSDATE
        );
    END salvar_vinculo;
END interface_cadastro_medico_intercambio_pck;
/
