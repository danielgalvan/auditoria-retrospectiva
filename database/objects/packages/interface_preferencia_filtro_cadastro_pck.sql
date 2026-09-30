/* Persiste automaticamente os filtros pessoais das telas de Cadastros. */
CREATE OR REPLACE PACKAGE interface_preferencia_filtro_cadastro_pck AS
    /* Consulta os filtros do usuário e contexto informados. */
    PROCEDURE obter(
        p_nm_usuario           IN VARCHAR2,
        p_ie_contexto          IN VARCHAR2,
        p_nr_seq_classificacao IN NUMBER,
        p_cursor               OUT SYS_REFCURSOR
    );

    /* Cria ou sobrescreve os filtros sem confirmar a transação. */
    PROCEDURE salvar(
        p_nm_usuario           IN VARCHAR2,
        p_ie_contexto          IN VARCHAR2,
        p_nr_seq_classificacao IN NUMBER,
        p_ds_filtros           IN CLOB,
        p_nr_sequencia         OUT NUMBER
    );
END interface_preferencia_filtro_cadastro_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_preferencia_filtro_cadastro_pck AS
    PROCEDURE normalizar_contexto(
        p_nm_usuario           IN  VARCHAR2,
        p_ie_contexto          IN  VARCHAR2,
        p_nr_seq_classificacao IN  NUMBER,
        p_usuario_normalizado  OUT VARCHAR2,
        p_contexto_normalizado OUT VARCHAR2,
        p_classificacao_normalizada OUT NUMBER
    ) IS
    BEGIN
        p_usuario_normalizado := UPPER(TRIM(p_nm_usuario));
        IF p_usuario_normalizado IS NULL THEN
            RAISE_APPLICATION_ERROR(-20111, 'Informe o usuário da preferência.');
        END IF;

        IF LENGTHB(p_usuario_normalizado) > 100 THEN
            RAISE_APPLICATION_ERROR(-20111, 'O usuário excede o tamanho permitido.');
        END IF;

        p_contexto_normalizado := UPPER(TRIM(p_ie_contexto));
        IF p_contexto_normalizado IS NULL
           OR p_contexto_normalizado NOT IN ('C', 'G', 'P') THEN
            RAISE_APPLICATION_ERROR(
                -20112,
                'Contexto inválido. Use C para classificações, G para grupos ou P para perfis.'
            );
        END IF;

        IF p_contexto_normalizado = 'G' THEN
            IF p_nr_seq_classificacao IS NULL
               OR p_nr_seq_classificacao <= 0
               OR p_nr_seq_classificacao <> TRUNC(p_nr_seq_classificacao)
               OR p_nr_seq_classificacao > 9999999999 THEN
                RAISE_APPLICATION_ERROR(
                    -20113,
                    'Informe uma classificação válida para o contexto de grupos.'
                );
            END IF;

            p_classificacao_normalizada := p_nr_seq_classificacao;
        ELSE
            IF p_nr_seq_classificacao IS NOT NULL
               AND p_nr_seq_classificacao <> 0 THEN
                RAISE_APPLICATION_ERROR(
                    -20113,
                    'Não informe classificação para os contextos de classificações ou perfis.'
                );
            END IF;

            p_classificacao_normalizada := 0;
        END IF;
    END normalizar_contexto;

    PROCEDURE validar_json(p_ds_filtros IN CLOB) IS
        v_filtros JSON_OBJECT_T;
    BEGIN
        IF p_ds_filtros IS NULL THEN
            RAISE_APPLICATION_ERROR(-20114, 'Informe os filtros em formato JSON.');
        END IF;

        BEGIN
            v_filtros := JSON_OBJECT_T.parse(p_ds_filtros);
        EXCEPTION
            WHEN OTHERS THEN
                RAISE_APPLICATION_ERROR(-20114, 'Os filtros devem ser um objeto JSON válido.');
        END;
    END validar_json;

    PROCEDURE obter(
        p_nm_usuario           IN VARCHAR2,
        p_ie_contexto          IN VARCHAR2,
        p_nr_seq_classificacao IN NUMBER,
        p_cursor               OUT SYS_REFCURSOR
    ) IS
        v_usuario      VARCHAR2(100);
        v_contexto     VARCHAR2(1);
        v_classificacao NUMBER(10);
    BEGIN
        normalizar_contexto(
            p_nm_usuario,
            p_ie_contexto,
            p_nr_seq_classificacao,
            v_usuario,
            v_contexto,
            v_classificacao
        );

        OPEN p_cursor FOR
            SELECT nr_sequencia,
                   nm_usuario,
                   ie_contexto,
                   nr_seq_classificacao,
                   ds_filtros,
                   dt_criacao,
                   dt_atualizacao
              FROM interface_preferencia_filtro_cadastro
             WHERE nm_usuario = v_usuario
               AND ie_contexto = v_contexto
               AND nr_seq_classificacao = v_classificacao;
    END obter;

    PROCEDURE salvar(
        p_nm_usuario           IN VARCHAR2,
        p_ie_contexto          IN VARCHAR2,
        p_nr_seq_classificacao IN NUMBER,
        p_ds_filtros           IN CLOB,
        p_nr_sequencia         OUT NUMBER
    ) IS
        v_usuario       VARCHAR2(100);
        v_contexto      VARCHAR2(1);
        v_classificacao NUMBER(10);
    BEGIN
        p_nr_sequencia := NULL;

        normalizar_contexto(
            p_nm_usuario,
            p_ie_contexto,
            p_nr_seq_classificacao,
            v_usuario,
            v_contexto,
            v_classificacao
        );
        validar_json(p_ds_filtros);

        UPDATE interface_preferencia_filtro_cadastro
           SET ds_filtros = p_ds_filtros,
               dt_atualizacao = SYSDATE
         WHERE nm_usuario = v_usuario
           AND ie_contexto = v_contexto
           AND nr_seq_classificacao = v_classificacao;

        IF SQL%ROWCOUNT = 0 THEN
            BEGIN
                INSERT INTO interface_preferencia_filtro_cadastro (
                    nr_sequencia,
                    nm_usuario,
                    ie_contexto,
                    nr_seq_classificacao,
                    ds_filtros,
                    dt_criacao,
                    dt_atualizacao
                ) VALUES (
                    interface_preferencia_filtro_cadastro_seq.NEXTVAL,
                    v_usuario,
                    v_contexto,
                    v_classificacao,
                    p_ds_filtros,
                    SYSDATE,
                    SYSDATE
                ) RETURNING nr_sequencia INTO p_nr_sequencia;
            EXCEPTION
                WHEN DUP_VAL_ON_INDEX THEN
                    UPDATE interface_preferencia_filtro_cadastro
                       SET ds_filtros = p_ds_filtros,
                           dt_atualizacao = SYSDATE
                     WHERE nm_usuario = v_usuario
                       AND ie_contexto = v_contexto
                       AND nr_seq_classificacao = v_classificacao;

                    IF SQL%ROWCOUNT <> 1 THEN
                        RAISE_APPLICATION_ERROR(
                            -20115,
                            'Não foi possível salvar os filtros no contexto informado.'
                        );
                    END IF;
            END;
        END IF;

        IF p_nr_sequencia IS NULL THEN
            SELECT nr_sequencia
              INTO p_nr_sequencia
              FROM interface_preferencia_filtro_cadastro
             WHERE nm_usuario = v_usuario
               AND ie_contexto = v_contexto
               AND nr_seq_classificacao = v_classificacao;
        END IF;
    END salvar;
END interface_preferencia_filtro_cadastro_pck;
/
