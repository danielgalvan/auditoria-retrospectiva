CREATE OR REPLACE PACKAGE interface_cadastro_ocorrencia_pck AS
    PROCEDURE obter_catalogo(
        p_cursor OUT SYS_REFCURSOR
    );

    PROCEDURE salvar_configuracao(
        p_nr_seq_ocorrencia  IN NUMBER,
        p_ie_tipo_ocorrencia IN VARCHAR2,
        p_ie_habilitado      IN VARCHAR2,
        p_nm_usuario         IN VARCHAR2
    );
END interface_cadastro_ocorrencia_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_cadastro_ocorrencia_pck AS
    PROCEDURE obter_catalogo(
        p_cursor OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT ocorrencia.nr_sequencia,
                   ocorrencia.cd_ocorrencia,
                   ocorrencia.ds_ocorrencia,
                   classificacao.ds_classificacao,
                   configuracao.ie_tipo_ocorrencia,
                   NVL(configuracao.ie_habilitado, 'N') ie_habilitado
              FROM pls_ocorrencia ocorrencia
              LEFT JOIN pls_ocorrencia_classif classificacao
                ON classificacao.nr_sequencia = ocorrencia.nr_seq_classif
              LEFT JOIN interface_ocorrencia_config configuracao
                ON configuracao.nr_seq_ocorrencia = ocorrencia.nr_sequencia
             WHERE ocorrencia.ie_situacao = 'A'
             ORDER BY ocorrencia.cd_ocorrencia,
                      ocorrencia.ds_ocorrencia,
                      ocorrencia.nr_sequencia;
    END obter_catalogo;

    PROCEDURE salvar_configuracao(
        p_nr_seq_ocorrencia  IN NUMBER,
        p_ie_tipo_ocorrencia IN VARCHAR2,
        p_ie_habilitado      IN VARCHAR2,
        p_nm_usuario         IN VARCHAR2
    ) IS
        v_tipo_ocorrencia VARCHAR2(1) := UPPER(TRIM(p_ie_tipo_ocorrencia));
        v_habilitado      VARCHAR2(1) := UPPER(TRIM(p_ie_habilitado));
        v_usuario         VARCHAR2(100) := UPPER(TRIM(p_nm_usuario));
        v_ocorrencias     NUMBER;
    BEGIN
        IF p_nr_seq_ocorrencia IS NULL OR p_nr_seq_ocorrencia <= 0
           OR v_usuario IS NULL OR LENGTHB(v_usuario) > 100
           OR v_habilitado IS NULL OR v_habilitado NOT IN ('S', 'N') THEN
            RAISE_APPLICATION_ERROR(-20301, 'Informe dados válidos para configurar a ocorrência.');
        END IF;

        IF (v_tipo_ocorrencia IS NOT NULL AND v_tipo_ocorrencia NOT IN ('A', 'P'))
           OR (v_habilitado = 'S' AND v_tipo_ocorrencia IS NULL) THEN
            RAISE_APPLICATION_ERROR(-20302, 'Selecione um tipo válido antes de habilitar a ocorrência.');
        END IF;

        SELECT COUNT(1)
          INTO v_ocorrencias
          FROM pls_ocorrencia
         WHERE nr_sequencia = p_nr_seq_ocorrencia
           AND ie_situacao = 'A';

        IF v_ocorrencias <> 1 THEN
            RAISE_APPLICATION_ERROR(-20303, 'Ocorrência ativa não encontrada no Tasy.');
        END IF;

        MERGE INTO interface_ocorrencia_config destino
        USING (
            SELECT p_nr_seq_ocorrencia nr_seq_ocorrencia
              FROM dual
        ) origem
           ON (destino.nr_seq_ocorrencia = origem.nr_seq_ocorrencia)
        WHEN MATCHED THEN
            UPDATE SET destino.ie_tipo_ocorrencia = v_tipo_ocorrencia,
                       destino.ie_habilitado = v_habilitado,
                       destino.nm_usuario = v_usuario,
                       destino.dt_atualizacao = SYSDATE
        WHEN NOT MATCHED THEN
            INSERT (
                nr_seq_ocorrencia,
                ie_tipo_ocorrencia,
                ie_habilitado,
                nm_usuario,
                dt_atualizacao
            )
            VALUES (
                p_nr_seq_ocorrencia,
                v_tipo_ocorrencia,
                v_habilitado,
                v_usuario,
                SYSDATE
            );
    END salvar_configuracao;
END interface_cadastro_ocorrencia_pck;
/
