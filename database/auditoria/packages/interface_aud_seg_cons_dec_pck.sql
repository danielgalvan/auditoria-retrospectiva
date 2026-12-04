/* Regras e persistência das decisões da ficha de Segunda Consulta. */
CREATE OR REPLACE PACKAGE interface_aud_seg_cons_dec_pck AS
    PROCEDURE obter_decisao(
        p_nr_seq_analise IN NUMBER,
        p_nr_seq_guia IN NUMBER,
        p_cursor OUT SYS_REFCURSOR
    );

    PROCEDURE salvar_decisao(
        p_nr_seq_analise IN NUMBER,
        p_nr_seq_guia IN NUMBER,
        p_decisao IN VARCHAR2,
        p_complemento IN VARCHAR2,
        p_nm_usuario IN VARCHAR2
    );
END interface_aud_seg_cons_dec_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_aud_seg_cons_dec_pck AS
    PROCEDURE obter_decisao(
        p_nr_seq_analise IN NUMBER,
        p_nr_seq_guia IN NUMBER,
        p_cursor OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT CASE decisao.ie_decisao
                       WHEN 'N' THEN 'sem_acao'
                       WHEN 'L' THEN 'liberar'
                       WHEN 'G' THEN 'glosar'
                   END decisao,
                   decisao.ds_complemento,
                   decisao.nm_usuario,
                   decisao.dt_atualizacao
              FROM interface_aud_seg_cons_decisao decisao
             WHERE decisao.nr_seq_analise = p_nr_seq_analise
               AND decisao.nr_seq_guia = p_nr_seq_guia;
    END obter_decisao;

    PROCEDURE salvar_decisao(
        p_nr_seq_analise IN NUMBER,
        p_nr_seq_guia IN NUMBER,
        p_decisao IN VARCHAR2,
        p_complemento IN VARCHAR2,
        p_nm_usuario IN VARCHAR2
    ) IS
        v_decisao VARCHAR2(1);
        v_total NUMBER;
    BEGIN
        IF p_nr_seq_analise IS NULL OR p_nr_seq_analise <= 0
           OR p_nr_seq_guia IS NULL OR p_nr_seq_guia <= 0
           OR TRIM(p_nm_usuario) IS NULL THEN
            RAISE_APPLICATION_ERROR(-20041, 'Informe análise, guia e usuário válidos.');
        END IF;

        v_decisao := CASE LOWER(TRIM(p_decisao))
                         WHEN 'sem_acao' THEN 'N'
                         WHEN 'liberar' THEN 'L'
                         WHEN 'glosar' THEN 'G'
                     END;
        IF v_decisao IS NULL THEN
            RAISE_APPLICATION_ERROR(-20042, 'Decisão de Segunda Consulta inválida.');
        END IF;

        SELECT COUNT(*)
          INTO v_total
          FROM pls_conta conta
         WHERE conta.nr_seq_analise = p_nr_seq_analise
           AND conta.nr_seq_guia = p_nr_seq_guia;

        IF v_total = 0 THEN
            RAISE_APPLICATION_ERROR(-20043, 'A guia informada não pertence à análise.');
        END IF;

        MERGE INTO interface_aud_seg_cons_decisao destino
        USING (
            SELECT p_nr_seq_analise nr_seq_analise,
                   p_nr_seq_guia nr_seq_guia
              FROM dual
        ) origem
           ON (destino.nr_seq_analise = origem.nr_seq_analise
           AND destino.nr_seq_guia = origem.nr_seq_guia)
        WHEN MATCHED THEN UPDATE SET
             destino.ie_decisao = v_decisao,
             destino.ds_complemento = NULLIF(TRIM(p_complemento), ''),
             destino.nm_usuario = UPPER(TRIM(p_nm_usuario)),
             destino.dt_atualizacao = SYSDATE
        WHEN NOT MATCHED THEN INSERT (
             nr_seq_analise,
             nr_seq_guia,
             ie_decisao,
             ds_complemento,
             nm_usuario
        ) VALUES (
             p_nr_seq_analise,
             p_nr_seq_guia,
             v_decisao,
             NULLIF(TRIM(p_complemento), ''),
             UPPER(TRIM(p_nm_usuario))
        );
    END salvar_decisao;
END interface_aud_seg_cons_dec_pck;
/
