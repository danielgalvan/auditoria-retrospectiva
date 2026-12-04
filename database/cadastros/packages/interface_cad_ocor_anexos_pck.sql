CREATE OR REPLACE PACKAGE interface_cad_ocor_anexos_pck AS
    PROCEDURE obter_anexos(
        p_nr_seq_ocorrencia IN NUMBER,
        p_cursor            OUT SYS_REFCURSOR
    );

    PROCEDURE obter_caminho_anexo(
        p_nr_seq_ocorrencia IN NUMBER,
        p_nr_sequencia      IN NUMBER,
        p_cursor            OUT SYS_REFCURSOR
    );

    PROCEDURE salvar_anexo(
        p_nr_seq_ocorrencia IN NUMBER,
        p_nm_anexo          IN VARCHAR2,
        p_dt_anexo          IN DATE,
        p_ds_anexo          IN VARCHAR2,
        p_nm_usuario        IN VARCHAR2,
        p_nr_sequencia      OUT NUMBER
    );

    PROCEDURE atualizar_anexo(
        p_nr_seq_ocorrencia IN NUMBER,
        p_nr_sequencia      IN NUMBER,
        p_nm_anexo          IN VARCHAR2,
        p_dt_anexo          IN DATE,
        p_ds_anexo          IN VARCHAR2,
        p_nm_usuario        IN VARCHAR2,
        p_ds_anexo_anterior OUT VARCHAR2
    );

    PROCEDURE excluir_anexo(
        p_nr_seq_ocorrencia IN NUMBER,
        p_nr_sequencia      IN NUMBER,
        p_nm_usuario        IN VARCHAR2,
        p_ds_anexo          OUT VARCHAR2
    );
END interface_cad_ocor_anexos_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_cad_ocor_anexos_pck AS
    PROCEDURE obter_anexos(
        p_nr_seq_ocorrencia IN NUMBER,
        p_cursor            OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT nr_sequencia,
                   nm_anexo,
                   ds_anexo,
                   dt_anexo,
                   nm_usuario
              FROM pls_ocorrencia_anexo
             WHERE nr_seq_ocorrencia = p_nr_seq_ocorrencia
             ORDER BY dt_anexo DESC NULLS LAST,
                      nr_sequencia DESC;
    END obter_anexos;

    PROCEDURE obter_caminho_anexo(
        p_nr_seq_ocorrencia IN NUMBER,
        p_nr_sequencia      IN NUMBER,
        p_cursor            OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT ds_anexo
              FROM pls_ocorrencia_anexo
             WHERE nr_seq_ocorrencia = p_nr_seq_ocorrencia
               AND nr_sequencia = p_nr_sequencia;
    END obter_caminho_anexo;

    PROCEDURE salvar_anexo(
        p_nr_seq_ocorrencia IN NUMBER,
        p_nm_anexo          IN VARCHAR2,
        p_dt_anexo          IN DATE,
        p_ds_anexo          IN VARCHAR2,
        p_nm_usuario        IN VARCHAR2,
        p_nr_sequencia      OUT NUMBER
    ) IS
        v_usuario       VARCHAR2(60) := TRIM(p_nm_usuario);
        v_nm_anexo      VARCHAR2(1020) := TRIM(p_nm_anexo);
        v_ds_anexo      VARCHAR2(1020) := TRIM(p_ds_anexo);
        v_ocorrencias   NUMBER;
    BEGIN
        IF v_ds_anexo IS NOT NULL AND LENGTH(v_ds_anexo) > 255 THEN
            RAISE_APPLICATION_ERROR(-20407, 'O caminho do arquivo excede 255 caracteres.');
        END IF;

        IF p_nr_seq_ocorrencia IS NULL OR p_nr_seq_ocorrencia <= 0
           OR v_usuario IS NULL OR LENGTHB(v_usuario) > 60
           OR v_nm_anexo IS NULL OR LENGTH(v_nm_anexo) > 255
           OR p_dt_anexo IS NULL
           OR v_ds_anexo IS NULL
           OR SUBSTR(v_ds_anexo, 1, 15) <> 'tasy-storage://' THEN
            RAISE_APPLICATION_ERROR(-20401, 'Informe dados válidos para incluir o anexo.');
        END IF;

        SELECT COUNT(1)
          INTO v_ocorrencias
          FROM pls_ocorrencia
         WHERE nr_sequencia = p_nr_seq_ocorrencia;

        IF v_ocorrencias <> 1 THEN
            RAISE_APPLICATION_ERROR(-20402, 'Ocorrência não encontrada no Tasy.');
        END IF;

        p_nr_sequencia := pls_ocorrencia_anexo_seq.NEXTVAL;

        INSERT INTO pls_ocorrencia_anexo (
            nr_sequencia,
            nr_seq_ocorrencia,
            dt_anexo,
            ds_anexo,
            dt_atualizacao,
            nm_usuario,
            dt_atualizacao_nrec,
            nm_usuario_nrec,
            nm_anexo
        )
        VALUES (
            p_nr_sequencia,
            p_nr_seq_ocorrencia,
            p_dt_anexo,
            v_ds_anexo,
            SYSDATE,
            v_usuario,
            SYSDATE,
            v_usuario,
            v_nm_anexo
        );
    END salvar_anexo;

    PROCEDURE atualizar_anexo(
        p_nr_seq_ocorrencia IN NUMBER,
        p_nr_sequencia      IN NUMBER,
        p_nm_anexo          IN VARCHAR2,
        p_dt_anexo          IN DATE,
        p_ds_anexo          IN VARCHAR2,
        p_nm_usuario        IN VARCHAR2,
        p_ds_anexo_anterior OUT VARCHAR2
    ) IS
        v_usuario  VARCHAR2(60) := TRIM(p_nm_usuario);
        v_nm_anexo VARCHAR2(1020) := TRIM(p_nm_anexo);
        v_ds_anexo VARCHAR2(1020) := TRIM(p_ds_anexo);
        v_vinculos_arquivo NUMBER;
    BEGIN
        IF v_ds_anexo IS NOT NULL AND LENGTH(v_ds_anexo) > 255 THEN
            RAISE_APPLICATION_ERROR(-20407, 'O caminho do arquivo excede 255 caracteres.');
        END IF;

        IF p_nr_seq_ocorrencia IS NULL OR p_nr_seq_ocorrencia <= 0
           OR p_nr_sequencia IS NULL OR p_nr_sequencia <= 0
           OR v_usuario IS NULL OR LENGTHB(v_usuario) > 60
           OR (v_nm_anexo IS NOT NULL AND LENGTH(v_nm_anexo) > 255)
           OR (v_ds_anexo IS NOT NULL
               AND SUBSTR(v_ds_anexo, 1, 15) <> 'tasy-storage://')
           OR (v_nm_anexo IS NULL AND p_dt_anexo IS NULL AND v_ds_anexo IS NULL) THEN
            RAISE_APPLICATION_ERROR(-20403, 'Informe dados válidos para atualizar o anexo.');
        END IF;

        SELECT ds_anexo
          INTO p_ds_anexo_anterior
          FROM pls_ocorrencia_anexo
         WHERE nr_seq_ocorrencia = p_nr_seq_ocorrencia
           AND nr_sequencia = p_nr_sequencia
           FOR UPDATE;

        UPDATE pls_ocorrencia_anexo
           SET nm_anexo = NVL(v_nm_anexo, nm_anexo),
               dt_anexo = NVL(p_dt_anexo, dt_anexo),
               ds_anexo = NVL(v_ds_anexo, ds_anexo),
               dt_atualizacao = SYSDATE,
               nm_usuario = v_usuario,
               dt_atualizacao_nrec = SYSDATE,
               nm_usuario_nrec = v_usuario
         WHERE nr_seq_ocorrencia = p_nr_seq_ocorrencia
           AND nr_sequencia = p_nr_sequencia;

        IF v_ds_anexo IS NOT NULL
           AND v_ds_anexo <> p_ds_anexo_anterior
           AND p_ds_anexo_anterior IS NOT NULL THEN
            SELECT COUNT(1)
              INTO v_vinculos_arquivo
              FROM pls_ocorrencia_anexo
             WHERE ds_anexo = p_ds_anexo_anterior;

            IF v_vinculos_arquivo > 0 THEN
                p_ds_anexo_anterior := NULL;
            END IF;
        END IF;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(-20404, 'Anexo não encontrado nesta ocorrência.');
    END atualizar_anexo;

    PROCEDURE excluir_anexo(
        p_nr_seq_ocorrencia IN NUMBER,
        p_nr_sequencia      IN NUMBER,
        p_nm_usuario        IN VARCHAR2,
        p_ds_anexo          OUT VARCHAR2
    ) IS
        v_usuario VARCHAR2(60) := TRIM(p_nm_usuario);
        v_vinculos_arquivo NUMBER;
    BEGIN
        IF p_nr_seq_ocorrencia IS NULL OR p_nr_seq_ocorrencia <= 0
           OR p_nr_sequencia IS NULL OR p_nr_sequencia <= 0
           OR v_usuario IS NULL OR LENGTHB(v_usuario) > 60 THEN
            RAISE_APPLICATION_ERROR(-20405, 'Informe dados válidos para excluir o anexo.');
        END IF;

        SELECT ds_anexo
          INTO p_ds_anexo
          FROM pls_ocorrencia_anexo
         WHERE nr_seq_ocorrencia = p_nr_seq_ocorrencia
           AND nr_sequencia = p_nr_sequencia
           FOR UPDATE;

        DELETE FROM pls_ocorrencia_anexo
         WHERE nr_seq_ocorrencia = p_nr_seq_ocorrencia
           AND nr_sequencia = p_nr_sequencia;

        IF p_ds_anexo IS NOT NULL THEN
            SELECT COUNT(1)
              INTO v_vinculos_arquivo
              FROM pls_ocorrencia_anexo
             WHERE ds_anexo = p_ds_anexo;

            IF v_vinculos_arquivo > 0 THEN
                p_ds_anexo := NULL;
            END IF;
        END IF;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(-20406, 'Anexo não encontrado nesta ocorrência.');
    END excluir_anexo;
END interface_cad_ocor_anexos_pck;
/
