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
    /* Lista membros com papel Médica para o relatório de intercâmbio. */
    PROCEDURE obter_medicos_habilitados(p_cursor OUT SYS_REFCURSOR);
    /* Aplica no Oracle os filtros da lista de médicos para o papel da sessão. */
    PROCEDURE obter_medicos_relatorio(
        p_ie_papel IN VARCHAR2,
        p_nm_usuario IN VARCHAR2,
        p_cursor OUT SYS_REFCURSOR
    );

END interface_cadastro_medico_intercambio_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_cadastro_medico_intercambio_pck AS
    PROCEDURE obter_catalogo(p_cursor OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT medico.nr_sequencia cd,
                   medico.ds,
                   medico.nm_usuario_exec,
                   medico.ie_situacao,
                   medico.ds_papel,
                   medico.ie_ativo,
                   medico.nm_usuario,
                   medico.dt_atualizacao
              FROM interface_medico_intercambio_equipe_v medico
             WHERE medico.rn = 1
             ORDER BY medico.ds, medico.nr_sequencia;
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
          FROM interface_medico_intercambio_equipe_v membro
         WHERE membro.nr_sequencia = p_nr_seq_membro_grupo
           AND membro.rn = 1;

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
        v_nm_usuario VARCHAR2(100);
        v_usuarios_json CLOB;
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
          FROM interface_medico_intercambio_equipe_v membro
         WHERE membro.nr_sequencia = p_nr_seq_membro_grupo
           AND membro.rn = 1;

        IF v_total <> 1 THEN
            RAISE_APPLICATION_ERROR(-20033, 'Usuário não encontrado no catálogo do Tasy.');
        END IF;

        SELECT UPPER(TRIM(membro.nm_usuario_exec))
          INTO v_nm_usuario
          FROM interface_medico_intercambio_equipe_v membro
         WHERE membro.nr_sequencia = p_nr_seq_membro_grupo
           AND membro.rn = 1;

        SELECT JSON_ARRAY(v_nm_usuario RETURNING CLOB)
          INTO v_usuarios_json
          FROM dual;

        interface_cadastro_usuario_auditoria_pck.salvar_papeis(
            v_usuarios_json,
            v_papel,
            p_nm_usuario,
            v_total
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
          FROM interface_medico_intercambio_equipe_v equipe
         WHERE equipe.nr_sequencia = p_nr_seq_membro
           AND equipe.ie_papel = p_ie_papel
           AND equipe.rn = 1;

        RETURN v_total = 1;
    END membro_tem_papel;

    PROCEDURE obter_vinculos(p_cursor OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT enfermeiro.nr_sequencia,
                   vinculo.nr_seq_medico,
                   medico.ds,
                   medico.nm_usuario_exec,
                   NVL(vinculo.ie_ativo, 'N') ie_ativo
              FROM interface_medico_intercambio_equipe_v enfermeiro
              LEFT JOIN interface_enfermeiro_medico_vinculo vinculo
                ON vinculo.nr_seq_enfermeiro = enfermeiro.nr_sequencia
              LEFT JOIN interface_medico_intercambio_equipe_v medico
                ON medico.nr_sequencia = vinculo.nr_seq_medico
               AND medico.rn = 1
             WHERE enfermeiro.rn = 1
               AND enfermeiro.ie_papel = 'E'
            ORDER BY enfermeiro.ds, enfermeiro.nr_sequencia;
    END obter_vinculos;

    PROCEDURE obter_medico_par_usuario(
        p_nm_usuario_exec IN VARCHAR2,
        p_cursor           OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_cursor FOR
            WITH enfermeiro AS (
                SELECT membro.nr_sequencia
                  FROM interface_medico_intercambio_equipe_v membro
                 WHERE membro.rn = 1
                   AND membro.ie_papel = 'E'
                   AND UPPER(TRIM(membro.nm_usuario_exec)) =
                       UPPER(TRIM(p_nm_usuario_exec))
            )
            SELECT medico.nr_sequencia,
                   medico.ds
              FROM enfermeiro
              JOIN interface_enfermeiro_medico_vinculo vinculo
                ON vinculo.nr_seq_enfermeiro = enfermeiro.nr_sequencia
               AND vinculo.ie_ativo = 'S'
              JOIN interface_medico_intercambio_equipe_v medico
                ON medico.nr_sequencia = vinculo.nr_seq_medico
               AND medico.rn = 1
               AND medico.ie_papel = 'M';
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
    PROCEDURE obter_medicos_habilitados (p_cursor OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT medico.ds,
                   medico.nr_sequencia cd,
                   medico.ie_situacao
              FROM interface_medico_intercambio_equipe_v medico
             WHERE medico.rn = 1
               AND medico.ie_papel = 'M'
             ORDER BY medico.ds;
    END;

    PROCEDURE obter_medicos_relatorio(
        p_ie_papel IN VARCHAR2,
        p_nm_usuario IN VARCHAR2,
        p_cursor OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT medico.ds,
                   medico.nr_sequencia,
                   medico.ie_situacao,
                   CASE
                       WHEN UPPER(TRIM(p_ie_papel)) = 'M'
                        AND UPPER(TRIM(medico.nm_usuario_exec)) =
                            UPPER(TRIM(p_nm_usuario))
                       THEN 'S'
                       ELSE 'N'
                   END ie_usuario_atual
              FROM interface_medico_intercambio_equipe_v medico
             WHERE medico.rn = 1
               AND medico.ie_papel = 'M'
               AND (
                   NVL(UPPER(TRIM(p_ie_papel)), '-') <> 'E'
                   OR medico.nr_sequencia = (
                       SELECT vinculo.nr_seq_medico
                         FROM interface_medico_intercambio_equipe_v enfermeiro
                         JOIN interface_enfermeiro_medico_vinculo vinculo
                           ON vinculo.nr_seq_enfermeiro = enfermeiro.nr_sequencia
                          AND vinculo.ie_ativo = 'S'
                         JOIN interface_medico_intercambio_equipe_v medico_par
                           ON medico_par.nr_sequencia = vinculo.nr_seq_medico
                          AND medico_par.rn = 1
                          AND medico_par.ie_papel = 'M'
                        WHERE enfermeiro.rn = 1
                          AND enfermeiro.ie_papel = 'E'
                          AND UPPER(TRIM(enfermeiro.nm_usuario_exec)) =
                              UPPER(TRIM(p_nm_usuario))
                   )
               )
             ORDER BY medico.ds;
    END;

END interface_cadastro_medico_intercambio_pck;
/
