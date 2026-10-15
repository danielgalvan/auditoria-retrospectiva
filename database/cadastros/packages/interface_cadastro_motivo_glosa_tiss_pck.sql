CREATE OR REPLACE PACKAGE interface_cadastro_motivo_glosa_tiss_pck AS
    PROCEDURE obter_catalogo(
        p_cursor OUT SYS_REFCURSOR
    );

    PROCEDURE salvar_habilitacao(
        p_nr_sequencias_json IN CLOB,
        p_ie_habilitado      IN VARCHAR2,
        p_nm_usuario         IN VARCHAR2,
        p_qt_atualizados     OUT NUMBER
    );

    PROCEDURE salvar_configuracao(
        p_nr_sequencias_json IN CLOB,
        p_ie_habilitado      IN VARCHAR2,
        p_ie_obriga_parecer  IN VARCHAR2,
        p_nm_usuario         IN VARCHAR2,
        p_qt_atualizados     OUT NUMBER
    );
END interface_cadastro_motivo_glosa_tiss_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_cadastro_motivo_glosa_tiss_pck AS
    PROCEDURE obter_catalogo(
        p_cursor OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT motivo.nr_sequencia,
                   motivo.cd_motivo_tiss,
                   motivo.ds_motivo_tiss,
                   NVL(configuracao.ie_habilitado, 'N') ie_habilitado,
                   NVL(configuracao.ie_obriga_parecer, 'N') ie_obriga_parecer,
                   configuracao.nm_usuario,
                   configuracao.dt_atualizacao
              FROM interface_motivo_glosa_tiss_elegivel_v motivo
              LEFT JOIN interface_motivo_glosa_tiss_config configuracao
                ON configuracao.nr_seq_motivo_glosa = motivo.nr_sequencia
             ORDER BY motivo.ds_motivo_tiss, motivo.nr_sequencia;
    END obter_catalogo;

    PROCEDURE salvar_configuracao(
        p_nr_sequencias_json IN CLOB,
        p_ie_habilitado      IN VARCHAR2,
        p_ie_obriga_parecer  IN VARCHAR2,
        p_nm_usuario         IN VARCHAR2,
        p_qt_atualizados     OUT NUMBER
    ) IS
        v_sequencias     JSON_ARRAY_T;
        v_nr_sequencia   NUMBER;
        v_habilitado     VARCHAR2(1) := UPPER(TRIM(p_ie_habilitado));
        v_obriga_parecer VARCHAR2(1) := UPPER(TRIM(p_ie_obriga_parecer));
        v_usuario        VARCHAR2(100) := UPPER(TRIM(p_nm_usuario));
        v_elegivel       NUMBER;
    BEGIN
        p_qt_atualizados := 0;

        IF (v_habilitado IS NULL AND v_obriga_parecer IS NULL)
           OR (v_habilitado IS NOT NULL AND v_habilitado NOT IN ('S', 'N'))
           OR (v_obriga_parecer IS NOT NULL AND v_obriga_parecer NOT IN ('S', 'N'))
           OR v_usuario IS NULL OR LENGTHB(v_usuario) > 100 THEN
            RAISE_APPLICATION_ERROR(-20211, 'Informe configurações e um usuário válidos.');
        END IF;

        IF p_nr_sequencias_json IS NULL THEN
            RAISE_APPLICATION_ERROR(-20212, 'Informe os motivos que serão atualizados.');
        END IF;

        BEGIN
            v_sequencias := JSON_ARRAY_T.parse(p_nr_sequencias_json);
        EXCEPTION
            WHEN OTHERS THEN
                RAISE_APPLICATION_ERROR(-20212, 'A lista de motivos deve ser um array JSON válido.');
        END;

        IF v_sequencias.get_size() = 0 OR v_sequencias.get_size() > 1000 THEN
            RAISE_APPLICATION_ERROR(-20212, 'A lista deve conter de 1 a 1000 motivos.');
        END IF;

        FOR indice IN 0 .. v_sequencias.get_size() - 1 LOOP
            BEGIN
                v_nr_sequencia := v_sequencias.get_number(indice);
            EXCEPTION
                WHEN OTHERS THEN
                    RAISE_APPLICATION_ERROR(-20212, 'A lista contém uma sequência inválida.');
            END;

            IF v_nr_sequencia IS NULL OR v_nr_sequencia <= 0
               OR v_nr_sequencia <> TRUNC(v_nr_sequencia) THEN
                RAISE_APPLICATION_ERROR(-20212, 'A lista contém uma sequência inválida.');
            END IF;

            SELECT COUNT(1)
              INTO v_elegivel
              FROM interface_motivo_glosa_tiss_elegivel_v motivo
             WHERE motivo.nr_sequencia = v_nr_sequencia;

            IF v_elegivel <> 1 THEN
                RAISE_APPLICATION_ERROR(-20213, 'Um ou mais motivos não estão disponíveis na versão TISS atual.');
            END IF;

            MERGE INTO interface_motivo_glosa_tiss_config destino
            USING (SELECT v_nr_sequencia nr_seq_motivo_glosa FROM dual) origem
               ON (destino.nr_seq_motivo_glosa = origem.nr_seq_motivo_glosa)
            WHEN MATCHED THEN
                UPDATE SET destino.ie_habilitado = NVL(v_habilitado, destino.ie_habilitado),
                           destino.ie_obriga_parecer = NVL(v_obriga_parecer, destino.ie_obriga_parecer),
                           destino.nm_usuario = v_usuario,
                           destino.dt_atualizacao = SYSDATE
            WHEN NOT MATCHED THEN
                INSERT (
                    nr_seq_motivo_glosa,
                    ie_habilitado,
                    ie_obriga_parecer,
                    nm_usuario,
                    dt_atualizacao
                ) VALUES (
                    v_nr_sequencia,
                    NVL(v_habilitado, 'N'),
                    NVL(v_obriga_parecer, 'N'),
                    v_usuario,
                    SYSDATE
                );

            p_qt_atualizados := p_qt_atualizados + 1;
        END LOOP;
    END salvar_configuracao;

    PROCEDURE salvar_habilitacao(
        p_nr_sequencias_json IN CLOB,
        p_ie_habilitado      IN VARCHAR2,
        p_nm_usuario         IN VARCHAR2,
        p_qt_atualizados     OUT NUMBER
    ) IS
    BEGIN
        salvar_configuracao(
            p_nr_sequencias_json,
            p_ie_habilitado,
            NULL,
            p_nm_usuario,
            p_qt_atualizados
        );
    END salvar_habilitacao;
END interface_cadastro_motivo_glosa_tiss_pck;
/
