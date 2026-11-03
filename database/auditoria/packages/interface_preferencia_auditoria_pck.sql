/* Persiste preferências da interface por contexto, tipo e escopo. */
CREATE OR REPLACE PACKAGE interface_preferencia_auditoria_pck AS
    /* Retorna a configuração e os dados de auditoria do escopo informado. */
    PROCEDURE obter(
        p_tipo_preferencia IN VARCHAR2,
        p_tipo_escopo      IN VARCHAR2,
        p_chave_escopo     IN VARCHAR2,
        p_cursor           OUT SYS_REFCURSOR,
        p_contexto         IN VARCHAR2 DEFAULT 'A'
    );

    /* Resolve a preferência automática com precedência usuário, perfil e área. */
    PROCEDURE obter_resolvida(
        p_tipo_preferencia IN VARCHAR2,
        p_contexto         IN VARCHAR2,
        p_origem           IN VARCHAR2,
        p_chave_usuario    IN VARCHAR2,
        p_chave_perfil     IN VARCHAR2,
        p_chave_area       IN VARCHAR2,
        p_cursor           OUT SYS_REFCURSOR
    );

    /* Cria ou sobrescreve a configuração sem confirmar a transação. */
    PROCEDURE salvar(
        p_tipo_preferencia IN VARCHAR2,
        p_tipo_escopo      IN VARCHAR2,
        p_chave_escopo     IN VARCHAR2,
        p_preferencia      IN CLOB,
        p_usuario          IN VARCHAR2,
        p_nr_sequencia     OUT NUMBER,
        p_contexto         IN VARCHAR2 DEFAULT 'A'
    );

    /* Exclui somente a configuração correspondente ao tipo e escopo informados. */
    PROCEDURE excluir(
        p_tipo_preferencia IN VARCHAR2,
        p_tipo_escopo      IN VARCHAR2,
        p_chave_escopo     IN VARCHAR2,
        p_contexto         IN VARCHAR2 DEFAULT 'A'
    );
END interface_preferencia_auditoria_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_preferencia_auditoria_pck AS
    PROCEDURE normalizar_contexto(
        p_contexto IN VARCHAR2,
        p_contexto_normalizado OUT VARCHAR2
    ) IS
    BEGIN
        p_contexto_normalizado := UPPER(TRIM(p_contexto));
        IF p_contexto_normalizado IS NULL
           OR p_contexto_normalizado NOT IN ('A', 'B', 'C') THEN
            RAISE_APPLICATION_ERROR(
                -20098,
                'Contexto de preferência inválido. Use A para auditorias, B para itens faturados ou C para detalhes da conta.'
            );
        END IF;
    END normalizar_contexto;

    PROCEDURE normalizar_tipo_preferencia(
        p_tipo_preferencia IN VARCHAR2,
        p_tipo_normalizado OUT VARCHAR2
    ) IS
    BEGIN
        p_tipo_normalizado := UPPER(TRIM(p_tipo_preferencia));
        IF p_tipo_normalizado IS NULL
           OR p_tipo_normalizado NOT IN ('L', 'O') THEN
            RAISE_APPLICATION_ERROR(
                -20091,
                'Tipo de preferência inválido. Use L para layout ou O para ordenação.'
            );
        END IF;
    END normalizar_tipo_preferencia;

    PROCEDURE validar_contexto_preferencia(
        p_contexto         IN VARCHAR2,
        p_tipo_preferencia IN VARCHAR2,
        p_tipo_escopo      IN VARCHAR2
    ) IS
    BEGIN
        IF p_contexto IN ('B', 'C') AND p_tipo_preferencia <> 'L' THEN
            RAISE_APPLICATION_ERROR(
                -20099,
                'Itens faturados e detalhes da conta aceitam somente preferência do tipo layout.'
            );
        END IF;

        IF p_contexto IN ('B', 'C') AND p_tipo_escopo <> 'U' THEN
            RAISE_APPLICATION_ERROR(
                -20100,
                'Itens faturados e detalhes da conta aceitam preferência somente por usuário.'
            );
        END IF;
    END validar_contexto_preferencia;

    PROCEDURE normalizar_escopo(
        p_tipo_preferencia IN  VARCHAR2,
        p_tipo_escopo      IN  VARCHAR2,
        p_chave_escopo     IN  VARCHAR2,
        p_tipo_normalizado OUT VARCHAR2,
        p_escopo_normalizado OUT VARCHAR2,
        p_chave_normalizada OUT VARCHAR2
    ) IS
    BEGIN
        normalizar_tipo_preferencia(p_tipo_preferencia, p_tipo_normalizado);
        p_escopo_normalizado := UPPER(TRIM(p_tipo_escopo));

        IF p_escopo_normalizado IS NULL
           OR p_escopo_normalizado NOT IN ('U', 'P', 'A') THEN
            RAISE_APPLICATION_ERROR(
                -20092,
                'Tipo de escopo inválido. Use U para usuário, P para perfil ou A para área.'
            );
        END IF;

        IF p_chave_escopo IS NULL OR TRIM(p_chave_escopo) IS NULL THEN
            RAISE_APPLICATION_ERROR(-20093, 'Informe a chave do escopo da preferência.');
        END IF;

        IF p_escopo_normalizado = 'P' THEN
            IF NOT REGEXP_LIKE(TRIM(p_chave_escopo), '^[0-9]+$') THEN
                RAISE_APPLICATION_ERROR(-20093, 'A chave do perfil deve ser numérica.');
            END IF;

            p_chave_normalizada := TO_CHAR(
                TO_NUMBER(TRIM(p_chave_escopo)),
                'FM9999999990'
            );
        ELSE
            p_chave_normalizada := UPPER(TRIM(p_chave_escopo));
        END IF;

        IF LENGTHB(p_chave_normalizada) > 100 THEN
            RAISE_APPLICATION_ERROR(-20093, 'A chave do escopo excede o tamanho permitido.');
        END IF;

        IF p_escopo_normalizado = 'A'
           AND p_chave_normalizada NOT IN ('G', 'E', 'M') THEN
            RAISE_APPLICATION_ERROR(
                -20093,
                'A chave da área deve corresponder a Gestão, Enfermagem ou Médica.'
            );
        END IF;
    END normalizar_escopo;

    PROCEDURE validar_json(p_preferencia IN CLOB) IS
        v_json JSON_OBJECT_T;
    BEGIN
        IF p_preferencia IS NULL THEN
            RAISE_APPLICATION_ERROR(-20094, 'Informe a configuração em formato JSON.');
        END IF;

        BEGIN
            v_json := JSON_OBJECT_T.parse(p_preferencia);
        EXCEPTION
            WHEN OTHERS THEN
                RAISE_APPLICATION_ERROR(-20094, 'A configuração deve ser um objeto JSON válido.');
        END;
    END validar_json;

    PROCEDURE obter(
        p_tipo_preferencia IN VARCHAR2,
        p_tipo_escopo      IN VARCHAR2,
        p_chave_escopo     IN VARCHAR2,
        p_cursor           OUT SYS_REFCURSOR,
        p_contexto         IN VARCHAR2 DEFAULT 'A'
    ) IS
        v_contexto         VARCHAR2(1);
        v_tipo_preferencia VARCHAR2(1);
        v_tipo_escopo      VARCHAR2(1);
        v_chave_escopo     VARCHAR2(100);
    BEGIN
        normalizar_contexto(p_contexto, v_contexto);
        normalizar_escopo(
            p_tipo_preferencia,
            p_tipo_escopo,
            p_chave_escopo,
            v_tipo_preferencia,
            v_tipo_escopo,
            v_chave_escopo
        );
        validar_contexto_preferencia(
            v_contexto,
            v_tipo_preferencia,
            v_tipo_escopo
        );

        OPEN p_cursor FOR
            SELECT nr_sequencia,
                   ie_tipo_preferencia,
                   ie_tipo_escopo,
                   ds_chave_escopo,
                   ds_preferencia,
                   nm_usuario_criacao,
                   nm_usuario_atualizacao,
                   dt_criacao,
                   dt_atualizacao
             FROM interface_preferencia_auditoria
             WHERE ie_contexto = v_contexto
               AND ie_tipo_preferencia = v_tipo_preferencia
               AND ie_tipo_escopo = v_tipo_escopo
               AND ds_chave_escopo = v_chave_escopo;
    END obter;

    PROCEDURE obter_resolvida(
        p_tipo_preferencia IN VARCHAR2,
        p_contexto         IN VARCHAR2,
        p_origem           IN VARCHAR2,
        p_chave_usuario    IN VARCHAR2,
        p_chave_perfil     IN VARCHAR2,
        p_chave_area       IN VARCHAR2,
        p_cursor           OUT SYS_REFCURSOR
    ) IS
        v_contexto              VARCHAR2(1);
        v_tipo_preferencia      VARCHAR2(1);
        v_origem                VARCHAR2(5);
        v_tipo_escopo           VARCHAR2(1);
        v_chave_selecionada     VARCHAR2(100);
        v_chave_usuario         VARCHAR2(100);
        v_chave_perfil          VARCHAR2(100);
        v_chave_area            VARCHAR2(100);
        v_tipo_normalizado      VARCHAR2(1);
        v_escopo_normalizado    VARCHAR2(1);
        v_chave_normalizada     VARCHAR2(100);
    BEGIN
        normalizar_contexto(p_contexto, v_contexto);
        normalizar_tipo_preferencia(p_tipo_preferencia, v_tipo_preferencia);
        v_origem := UPPER(TRIM(p_origem));

        IF v_origem IS NULL OR v_origem NOT IN ('AUTO', 'U', 'P', 'A') THEN
            RAISE_APPLICATION_ERROR(
                -20101,
                'Origem de preferência inválida. Use AUTO, U, P ou A.'
            );
        END IF;

        IF v_origem = 'AUTO' THEN
            IF p_chave_usuario IS NOT NULL THEN
                normalizar_escopo(
                    v_tipo_preferencia, 'U', p_chave_usuario,
                    v_tipo_normalizado, v_escopo_normalizado, v_chave_usuario
                );
            END IF;

            IF v_contexto = 'A' AND p_chave_perfil IS NOT NULL THEN
                normalizar_escopo(
                    v_tipo_preferencia, 'P', p_chave_perfil,
                    v_tipo_normalizado, v_escopo_normalizado, v_chave_perfil
                );
            END IF;

            IF v_contexto = 'A' AND p_chave_area IS NOT NULL THEN
                normalizar_escopo(
                    v_tipo_preferencia, 'A', p_chave_area,
                    v_tipo_normalizado, v_escopo_normalizado, v_chave_area
                );
            END IF;

            IF v_contexto IN ('B', 'C') THEN
                validar_contexto_preferencia(v_contexto, v_tipo_preferencia, 'U');
            END IF;

            OPEN p_cursor FOR
                SELECT nr_sequencia,
                       ie_tipo_preferencia,
                       ie_tipo_escopo,
                       ds_chave_escopo,
                       ds_preferencia,
                       nm_usuario_criacao,
                       nm_usuario_atualizacao,
                       dt_criacao,
                       dt_atualizacao
                  FROM (
                        SELECT nr_sequencia,
                               ie_tipo_preferencia,
                               ie_tipo_escopo,
                               ds_chave_escopo,
                               ds_preferencia,
                               nm_usuario_criacao,
                               nm_usuario_atualizacao,
                               dt_criacao,
                               dt_atualizacao
                          FROM interface_preferencia_auditoria
                         WHERE ie_contexto = v_contexto
                           AND ie_tipo_preferencia = v_tipo_preferencia
                           AND (
                               (ie_tipo_escopo = 'U' AND ds_chave_escopo = v_chave_usuario)
                               OR (v_contexto = 'A' AND ie_tipo_escopo = 'P'
                                   AND ds_chave_escopo = v_chave_perfil)
                               OR (v_contexto = 'A' AND ie_tipo_escopo = 'A'
                                   AND ds_chave_escopo = v_chave_area)
                           )
                         ORDER BY CASE ie_tipo_escopo
                                      WHEN 'U' THEN 1
                                      WHEN 'P' THEN 2
                                      WHEN 'A' THEN 3
                                      ELSE 4
                                  END
                       )
                 WHERE ROWNUM = 1;
            RETURN;
        END IF;

        v_tipo_escopo := v_origem;
        validar_contexto_preferencia(
            v_contexto,
            v_tipo_preferencia,
            v_tipo_escopo
        );

        IF v_origem = 'U' THEN
            v_chave_selecionada := p_chave_usuario;
        ELSIF v_origem = 'P' THEN
            v_chave_selecionada := p_chave_perfil;
        ELSE
            v_chave_selecionada := p_chave_area;
        END IF;

        IF v_chave_selecionada IS NOT NULL THEN
            normalizar_escopo(
                v_tipo_preferencia,
                v_tipo_escopo,
                v_chave_selecionada,
                v_tipo_normalizado,
                v_escopo_normalizado,
                v_chave_normalizada
            );
            v_chave_selecionada := v_chave_normalizada;
        END IF;

        OPEN p_cursor FOR
            SELECT nr_sequencia,
                   ie_tipo_preferencia,
                   ie_tipo_escopo,
                   ds_chave_escopo,
                   ds_preferencia,
                   nm_usuario_criacao,
                   nm_usuario_atualizacao,
                   dt_criacao,
                   dt_atualizacao
              FROM interface_preferencia_auditoria
             WHERE ie_contexto = v_contexto
               AND ie_tipo_preferencia = v_tipo_preferencia
               AND ie_tipo_escopo = v_tipo_escopo
               AND ds_chave_escopo = v_chave_selecionada;
    END obter_resolvida;

    PROCEDURE salvar(
        p_tipo_preferencia IN VARCHAR2,
        p_tipo_escopo      IN VARCHAR2,
        p_chave_escopo     IN VARCHAR2,
        p_preferencia      IN CLOB,
        p_usuario          IN VARCHAR2,
        p_nr_sequencia     OUT NUMBER,
        p_contexto         IN VARCHAR2 DEFAULT 'A'
    ) IS
        v_contexto         VARCHAR2(1);
        v_tipo_preferencia VARCHAR2(1);
        v_tipo_escopo      VARCHAR2(1);
        v_chave_escopo     VARCHAR2(100);
        v_usuario          VARCHAR2(100);
    BEGIN
        p_nr_sequencia := NULL;

        normalizar_contexto(p_contexto, v_contexto);
        normalizar_escopo(
            p_tipo_preferencia,
            p_tipo_escopo,
            p_chave_escopo,
            v_tipo_preferencia,
            v_tipo_escopo,
            v_chave_escopo
        );
        validar_contexto_preferencia(
            v_contexto,
            v_tipo_preferencia,
            v_tipo_escopo
        );
        validar_json(p_preferencia);

        v_usuario := TRIM(p_usuario);
        IF v_usuario IS NULL THEN
            RAISE_APPLICATION_ERROR(-20095, 'Informe o usuário que salvou a configuração.');
        END IF;

        IF LENGTHB(v_usuario) > 100 THEN
            RAISE_APPLICATION_ERROR(-20095, 'O usuário excede o tamanho permitido.');
        END IF;

        UPDATE interface_preferencia_auditoria
           SET ds_preferencia = p_preferencia,
               nm_usuario_atualizacao = v_usuario,
               dt_atualizacao = SYSDATE
         WHERE ie_tipo_preferencia = v_tipo_preferencia
           AND ie_contexto = v_contexto
           AND ie_tipo_escopo = v_tipo_escopo
           AND ds_chave_escopo = v_chave_escopo;

        IF SQL%ROWCOUNT = 0 THEN
            BEGIN
                INSERT INTO interface_preferencia_auditoria (
                    nr_sequencia,
                    ie_contexto,
                    ie_tipo_preferencia,
                    ie_tipo_escopo,
                    ds_chave_escopo,
                    ds_preferencia,
                    nm_usuario_criacao,
                    nm_usuario_atualizacao,
                    dt_criacao,
                    dt_atualizacao
                ) VALUES (
                    interface_preferencia_auditoria_seq.NEXTVAL,
                    v_contexto,
                    v_tipo_preferencia,
                    v_tipo_escopo,
                    v_chave_escopo,
                    p_preferencia,
                    v_usuario,
                    v_usuario,
                    SYSDATE,
                    SYSDATE
                ) RETURNING nr_sequencia INTO p_nr_sequencia;
            EXCEPTION
                WHEN DUP_VAL_ON_INDEX THEN
                    UPDATE interface_preferencia_auditoria
                       SET ds_preferencia = p_preferencia,
                           nm_usuario_atualizacao = v_usuario,
                           dt_atualizacao = SYSDATE
                     WHERE ie_tipo_preferencia = v_tipo_preferencia
                       AND ie_contexto = v_contexto
                       AND ie_tipo_escopo = v_tipo_escopo
                       AND ds_chave_escopo = v_chave_escopo;

                    IF SQL%ROWCOUNT <> 1 THEN
                        RAISE_APPLICATION_ERROR(
                            -20096,
                            'Não foi possível salvar a preferência no escopo informado.'
                        );
                    END IF;
            END;
        END IF;

        IF p_nr_sequencia IS NULL THEN
            SELECT nr_sequencia
              INTO p_nr_sequencia
             FROM interface_preferencia_auditoria
             WHERE ie_contexto = v_contexto
               AND ie_tipo_preferencia = v_tipo_preferencia
               AND ie_tipo_escopo = v_tipo_escopo
               AND ds_chave_escopo = v_chave_escopo;
        END IF;
    END salvar;

    PROCEDURE excluir(
        p_tipo_preferencia IN VARCHAR2,
        p_tipo_escopo      IN VARCHAR2,
        p_chave_escopo     IN VARCHAR2,
        p_contexto         IN VARCHAR2 DEFAULT 'A'
    ) IS
        v_contexto         VARCHAR2(1);
        v_tipo_preferencia VARCHAR2(1);
        v_tipo_escopo      VARCHAR2(1);
        v_chave_escopo     VARCHAR2(100);
    BEGIN
        normalizar_contexto(p_contexto, v_contexto);
        normalizar_escopo(
            p_tipo_preferencia,
            p_tipo_escopo,
            p_chave_escopo,
            v_tipo_preferencia,
            v_tipo_escopo,
            v_chave_escopo
        );
        validar_contexto_preferencia(
            v_contexto,
            v_tipo_preferencia,
            v_tipo_escopo
        );

        DELETE FROM interface_preferencia_auditoria
         WHERE ie_tipo_preferencia = v_tipo_preferencia
           AND ie_contexto = v_contexto
           AND ie_tipo_escopo = v_tipo_escopo
           AND ds_chave_escopo = v_chave_escopo;

        IF SQL%ROWCOUNT <> 1 THEN
            RAISE_APPLICATION_ERROR(-20097, 'Configuração de preferência não encontrada.');
        END IF;
    END excluir;
END interface_preferencia_auditoria_pck;
/
