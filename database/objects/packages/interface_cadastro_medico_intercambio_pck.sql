/* Configuração dos médicos do Tasy disponíveis no relatório de intercâmbio. */
CREATE OR REPLACE PACKAGE interface_cadastro_medico_intercambio_pck AS
    PROCEDURE obter_catalogo(p_cursor OUT SYS_REFCURSOR);
    PROCEDURE salvar_medico(
        p_nr_seq_membro_grupo IN NUMBER,
        p_ie_ativo            IN VARCHAR2,
        p_nm_usuario          IN VARCHAR2
    );
END interface_cadastro_medico_intercambio_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_cadastro_medico_intercambio_pck AS
    PROCEDURE obter_catalogo(p_cursor OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN p_cursor FOR
            WITH medicos AS (
                SELECT SUBSTR(obter_nome_usuario(nm_usuario_exec), 1, 80) ds,
                       nr_sequencia cd,
                       ie_situacao,
                       ROW_NUMBER() OVER (
                           PARTITION BY nm_usuario_exec
                           ORDER BY nr_sequencia
                       ) rn
                  FROM pls_membro_grupo_aud
                 WHERE ie_auditor_ptu = 'S'
            )
            SELECT medico.cd,
                   medico.ds,
                   medico.ie_situacao,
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
            RAISE_APPLICATION_ERROR(-20031, 'Informe o médico e o usuário.');
        END IF;

        IF v_ativo IS NULL OR v_ativo NOT IN ('S', 'N') THEN
            RAISE_APPLICATION_ERROR(-20032, 'Situação do médico inválida.');
        END IF;

        SELECT COUNT(*)
          INTO v_total
          FROM (
              SELECT nr_sequencia,
                     ROW_NUMBER() OVER (
                         PARTITION BY nm_usuario_exec
                         ORDER BY nr_sequencia
                     ) rn
                FROM pls_membro_grupo_aud
               WHERE ie_auditor_ptu = 'S'
          )
         WHERE nr_sequencia = p_nr_seq_membro_grupo
           AND rn = 1;

        IF v_total <> 1 THEN
            RAISE_APPLICATION_ERROR(-20033, 'Médico não encontrado no catálogo do Tasy.');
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
END interface_cadastro_medico_intercambio_pck;
/
