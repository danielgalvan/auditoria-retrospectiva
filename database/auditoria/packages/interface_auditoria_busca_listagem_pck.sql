/* Implementação da busca de auditorias que depende da carga nativa do Tasy. */
CREATE OR REPLACE PACKAGE interface_auditoria_busca_listagem_pck AS
    PROCEDURE obter(
        p_ds_param_busca     IN VARCHAR2,
        p_nm_usuario         IN VARCHAR2,
        p_cd_estabelecimento IN NUMBER,
        p_nr_id_transacao    IN OUT NUMBER,
        c1                   OUT SYS_REFCURSOR
    );
    PROCEDURE anexar_segunda_consulta(
        p_nr_seq_analise IN NUMBER,
        p_nm_usuario IN VARCHAR2,
        p_cd_estabelecimento IN NUMBER,
        p_nr_id_transacao IN NUMBER
    );
    PROCEDURE anexar_segunda_consulta_lote(
        p_analises IN CLOB,
        p_nm_usuario IN VARCHAR2,
        p_cd_estabelecimento IN NUMBER,
        p_nr_id_transacao IN NUMBER
    );
END interface_auditoria_busca_listagem_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_busca_listagem_pck AS
    TYPE t_filtros_busca IS RECORD (
        ds_param_busca_nativa VARCHAR2(32767),
        cd_perfil_ativo       NUMBER,
        cd_prestador          VARCHAR2(100),
        group_role            VARCHAR2(10),
        situacao_analise      PLS_INTEGER,
        date_filter_index    PLS_INTEGER,
        date_from            DATE,
        date_to              DATE,
        provider_protocol    VARCHAR2(255),
        value_filter         VARCHAR2(40),
        value_from           NUMBER,
        value_to             NUMBER,
        page_number          PLS_INTEGER,
        page_size            PLS_INTEGER,
        page_only            CHAR(1),
        sort_criteria        VARCHAR2(2000),
        criterion_sequence   NUMBER,
        criterion_type       VARCHAR2(1)
    );

    PROCEDURE remover_parametro(
        p_parametros IN OUT VARCHAR2,
        p_nome       IN VARCHAR2
    ) IS
        v_inicio PLS_INTEGER;
        v_fim    PLS_INTEGER;
    BEGIN
        v_inicio := INSTR(p_parametros, p_nome || '=');
        IF v_inicio > 0 THEN
            v_fim := INSTR(p_parametros, ';', v_inicio);
            IF v_fim = 0 THEN
                p_parametros := SUBSTR(p_parametros, 1, v_inicio - 1);
            ELSE
                p_parametros := SUBSTR(p_parametros, 1, v_inicio - 1)
                             || SUBSTR(p_parametros, v_fim + 1);
            END IF;
        END IF;
    END remover_parametro;

    PROCEDURE normalizar_filtros(
        p_ds_param_busca IN VARCHAR2,
        p_filtros        OUT t_filtros_busca
    ) IS
        v_status_param_inicio PLS_INTEGER;
        v_status_param_fim    PLS_INTEGER;
        v_sort_count          PLS_INTEGER;
        v_sort_token          VARCHAR2(100);
    BEGIN
        p_filtros.ds_param_busca_nativa := p_ds_param_busca;
        p_filtros.cd_perfil_ativo := TO_NUMBER(REGEXP_SUBSTR(
            p_ds_param_busca,
            '(^|;)interface_cd_perfil_ativo=([^;]*)',
            1, 1, NULL, 2
        ));
        p_filtros.cd_prestador := REGEXP_SUBSTR(
            p_ds_param_busca,
            '(^|;)interface_cd_prestador=([^;]*)',
            1, 1, NULL, 2
        );
        p_filtros.group_role := REGEXP_SUBSTR(
            p_ds_param_busca,
            '(^|;)interface_papel_grupo=([^;]*)',
            1, 1, NULL, 2
        );
        IF p_filtros.group_role IS NOT NULL
           AND p_filtros.group_role NOT IN ('G', 'E', 'M', 'N', 'O', 'S') THEN
            RAISE_APPLICATION_ERROR(-20071, 'Papel do grupo inválido para a pesquisa.');
        END IF;
        p_filtros.situacao_analise := 0;
        p_filtros.date_from := NULL;
        p_filtros.date_to := NULL;
        p_filtros.provider_protocol := REGEXP_SUBSTR(
            p_ds_param_busca,
            '(^|;)nr_protocolo_prestador=([^;]*)',
            1, 1, NULL, 2
        );
        p_filtros.date_filter_index := TO_NUMBER(REGEXP_SUBSTR(
            p_ds_param_busca,
            '(^|;)ie_tipo_data_rg[.]ItemIndex=([^;]*)',
            1, 1, NULL, 2
        ));

        -- Este índice é próprio da interface; a rotina nativa não filtra prazo.
        IF p_filtros.date_filter_index = 5 THEN
            p_filtros.date_from := TO_DATE(REGEXP_SUBSTR(
                p_ds_param_busca, '(^|;)dt_de=([^;]*)', 1, 1, NULL, 2
            ), 'DD/MM/YYYY');
            p_filtros.date_to := TO_DATE(REGEXP_SUBSTR(
                p_ds_param_busca, '(^|;)dt_ate=([^;]*)', 1, 1, NULL, 2
            ), 'DD/MM/YYYY');
        END IF;

        -- A rotina nativa já aplica "Pendentes" e "Assumidas" pelo usuário.
        IF INSTR(p_ds_param_busca, 'situacao_analise_rg.ItemIndex=1;') > 0 THEN
            p_filtros.situacao_analise := 1;
        ELSIF INSTR(p_ds_param_busca, 'situacao_analise_rg.ItemIndex=2;') > 0 THEN
            p_filtros.situacao_analise := 2;
        END IF;

        p_filtros.value_filter := REGEXP_SUBSTR(
            p_ds_param_busca, '(^|;)valor_filtro=([^;]*)', 1, 1, NULL, 2
        );
        p_filtros.value_from := TO_NUMBER(
            REPLACE(REGEXP_SUBSTR(
                p_ds_param_busca, '(^|;)valor_de=([^;]*)', 1, 1, NULL, 2
            ), ',', '.'),
            '999999999999999999D999999',
            'NLS_NUMERIC_CHARACTERS=''.,'''
        );
        p_filtros.value_to := TO_NUMBER(
            REPLACE(REGEXP_SUBSTR(
                p_ds_param_busca, '(^|;)valor_ate=([^;]*)', 1, 1, NULL, 2
            ), ',', '.'),
            '999999999999999999D999999',
            'NLS_NUMERIC_CHARACTERS=''.,'''
        );
        p_filtros.page_number := NVL(TO_NUMBER(REGEXP_SUBSTR(
            p_ds_param_busca, '(^|;)interface_page_number=([^;]*)', 1, 1, NULL, 2
        )), 1);
        p_filtros.page_size := TO_NUMBER(REGEXP_SUBSTR(
            p_ds_param_busca, '(^|;)interface_page_size=([^;]*)', 1, 1, NULL, 2
        ));
        p_filtros.page_only := NVL(REGEXP_SUBSTR(
            p_ds_param_busca, '(^|;)interface_page_only=([^;]*)', 1, 1, NULL, 2
        ), 'N');
        p_filtros.sort_criteria := REGEXP_SUBSTR(
            p_ds_param_busca, '(^|;)interface_sort_criteria=([^;]*)', 1, 1, NULL, 2
        );
        p_filtros.criterion_sequence := TO_NUMBER(REGEXP_SUBSTR(
            p_ds_param_busca,
            '(^|;)interface_nr_seq_criterio=([0-9]+)',
            1, 1, NULL, 2
        ));
        IF INSTR(p_ds_param_busca, 'interface_nr_seq_criterio=') > 0
           AND p_filtros.criterion_sequence IS NULL THEN
            RAISE_APPLICATION_ERROR(-20075, 'Número do critério inválido.');
        END IF;

        IF p_filtros.page_number < 1
           OR (p_filtros.page_size IS NOT NULL
               AND p_filtros.page_size NOT BETWEEN 1 AND 100)
           OR p_filtros.page_only NOT IN ('S', 'N') THEN
            RAISE_APPLICATION_ERROR(-20072, 'Parâmetros de paginação inválidos.');
        END IF;

        IF p_filtros.sort_criteria IS NOT NULL THEN
            v_sort_count := REGEXP_COUNT(p_filtros.sort_criteria, ',') + 1;
            IF v_sort_count > 24 THEN
                RAISE_APPLICATION_ERROR(-20074, 'Quantidade de critérios de ordenação inválida.');
            END IF;
            FOR v_index IN 1..v_sort_count LOOP
                v_sort_token := REGEXP_SUBSTR(p_filtros.sort_criteria, '[^,]+', 1, v_index);
                IF NOT REGEXP_LIKE(
                    v_sort_token,
                    '^(status|auditNumber|responsible|batch|providerProtocolNumber|batchProtocol|operatorGuide|accountType|guideType|group|providerCode|provider|beneficiary|cardNumber|receivedDate|attendanceDate|startDate|releasedDate|analysisDeadline|calculatedValue|discountedValue|releasedValue|analysisOrigin|beneficiaryType):(asc|desc)$'
                ) THEN
                    RAISE_APPLICATION_ERROR(-20074, 'Critério de ordenação inválido.');
                END IF;
            END LOOP;
        END IF;

        remover_parametro(p_filtros.ds_param_busca_nativa, 'valor_filtro');
        remover_parametro(p_filtros.ds_param_busca_nativa, 'valor_de');
        remover_parametro(p_filtros.ds_param_busca_nativa, 'valor_ate');
        remover_parametro(p_filtros.ds_param_busca_nativa, 'interface_page_number');
        remover_parametro(p_filtros.ds_param_busca_nativa, 'interface_page_size');
        remover_parametro(p_filtros.ds_param_busca_nativa, 'interface_page_only');
        remover_parametro(p_filtros.ds_param_busca_nativa, 'interface_sort_criteria');
        remover_parametro(p_filtros.ds_param_busca_nativa, 'interface_nr_seq_criterio');
        -- O filtro de Lote Prestador é aplicado na consulta final da interface.
        remover_parametro(p_filtros.ds_param_busca_nativa, 'nr_protocolo_prestador');
        -- Metadado de sessão da interface, não encaminhado ao filtro nativo do Tasy.
        remover_parametro(p_filtros.ds_param_busca_nativa, 'interface_cd_perfil_ativo');
        -- O código público é resolvido para NR_SEQUENCIA antes da chamada nativa.
        remover_parametro(p_filtros.ds_param_busca_nativa, 'interface_cd_prestador');
        -- O papel é aplicado após a carga nativa sobre os grupos habilitados.
        remover_parametro(p_filtros.ds_param_busca_nativa, 'interface_papel_grupo');
        -- Ignora o parâmetro legado; o papel vem do perfil ativo validado no Tasy.
        remover_parametro(p_filtros.ds_param_busca_nativa, 'ie_usuario_gestor');

        -- Status nativo e status calculado são combinados após a carga.
        IF INSTR(p_ds_param_busca, 'ds_status=') > 0
           AND INSTR(p_ds_param_busca, 'ie_tipo_situacao=') > 0 THEN
            remover_parametro(p_filtros.ds_param_busca_nativa, 'ds_status');
        END IF;
        v_status_param_inicio := INSTR(p_filtros.ds_param_busca_nativa, 'ie_tipo_situacao=');
        IF v_status_param_inicio > 0 THEN
            v_status_param_fim := INSTR(
                p_filtros.ds_param_busca_nativa, ';', v_status_param_inicio
            );
            IF v_status_param_fim = 0 THEN
                p_filtros.ds_param_busca_nativa := SUBSTR(
                    p_filtros.ds_param_busca_nativa, 1, v_status_param_inicio - 1
                );
            ELSE
                p_filtros.ds_param_busca_nativa :=
                    SUBSTR(p_filtros.ds_param_busca_nativa, 1, v_status_param_inicio - 1)
                    || SUBSTR(p_filtros.ds_param_busca_nativa, v_status_param_fim + 1);
            END IF;
        END IF;
    END normalizar_filtros;

    PROCEDURE adicionar_filtro_prestador(
        p_filtros            IN OUT t_filtros_busca,
        p_cd_estabelecimento IN NUMBER
    ) IS
        v_quantidade       PLS_INTEGER;
        v_nr_seq_prestador NUMBER;
    BEGIN
        IF p_filtros.cd_prestador IS NULL THEN
            RETURN;
        END IF;

        SELECT COUNT(DISTINCT prestador.nr_sequencia),
               MIN(prestador.nr_sequencia)
         INTO v_quantidade, v_nr_seq_prestador
          FROM pls_prestador prestador
         WHERE TRIM(TO_CHAR(prestador.cd_prestador)) = TRIM(p_filtros.cd_prestador)
           AND EXISTS (
               SELECT 1
                 FROM pls_prestador_pf_pj_v relacao
                WHERE relacao.nr_sequencia = prestador.nr_sequencia
                  AND relacao.cd_estabelecimento = p_cd_estabelecimento
                  AND relacao.ie_tipo_relacao <> 'F'
                  AND relacao.ie_situacao = 'A'
                  AND (relacao.dt_exclusao IS NULL OR relacao.dt_exclusao > SYSDATE)
           );

        -- Código inexistente/ambíguo nunca deve remover o filtro e ampliar a busca.
        IF v_quantidade <> 1 THEN
            v_nr_seq_prestador := -1;
        END IF;

        p_filtros.ds_param_busca_nativa :=
            RTRIM(p_filtros.ds_param_busca_nativa, ';')
            || ';nr_seq_prestador='
            || TO_CHAR(v_nr_seq_prestador)
            || ';';
    END adicionar_filtro_prestador;

    PROCEDURE obter_papel_efetivo(
        p_nm_usuario IN VARCHAR2,
        p_cd_perfil  IN NUMBER,
        p_ie_papel   OUT CHAR
    ) IS
        v_papel_usuario VARCHAR2(1);
    BEGIN
        interface_cadastro_usuario_auditoria_pck.obter_papel_usuario(
            p_nm_usuario,
            v_papel_usuario
        );

        IF v_papel_usuario IS NOT NULL THEN
            p_ie_papel := v_papel_usuario;
            RETURN;
        END IF;

        SELECT configuracao.ie_papel
          INTO p_ie_papel
          FROM perfil perfil
          JOIN interface_perfil_auditoria_config configuracao
            ON configuracao.cd_perfil = perfil.cd_perfil
           AND configuracao.ie_situacao = 'A'
         WHERE perfil.cd_perfil = p_cd_perfil
           AND perfil.ie_situacao = 'A'
           AND EXISTS (
               SELECT 1
                 FROM usuario_perfil usuario_perfil
                WHERE usuario_perfil.cd_perfil = perfil.cd_perfil
                  AND UPPER(TRIM(usuario_perfil.nm_usuario)) = UPPER(TRIM(p_nm_usuario))
           )
           AND EXISTS (
               SELECT 1
                 FROM funcao_perfil funcao_perfil
                WHERE funcao_perfil.cd_perfil = perfil.cd_perfil
                  AND funcao_perfil.cd_funcao = 1284
                  AND funcao_perfil.ie_html5 = 'S'
           );
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            -- Sem papel configurado, não libera o status reservado à Gestão.
            p_ie_papel := NULL;
    END obter_papel_efetivo;

    PROCEDURE carregar_dados_nativos(
        p_filtros           IN t_filtros_busca,
        p_nm_usuario        IN VARCHAR2,
        p_cd_estabelecimento IN NUMBER,
        p_nr_id_transacao   IN OUT NUMBER
    ) IS
    BEGIN
        alimenta_tb_busca_analise_js(
            ds_param_busca_p       => p_filtros.ds_param_busca_nativa,
            nm_usuario_p           => p_nm_usuario,
            cd_estabelecimento_p   => p_cd_estabelecimento,
            nr_id_transacao_p      => p_nr_id_transacao
        );

        -- Mantém a transação autônoma e o ponto de commit do fluxo existente.
        COMMIT;
    END carregar_dados_nativos;

    PROCEDURE anexar_segunda_consulta(
        p_nr_seq_analise IN NUMBER,
        p_nm_usuario IN VARCHAR2,
        p_cd_estabelecimento IN NUMBER,
        p_nr_id_transacao IN NUMBER
    ) IS
        PRAGMA AUTONOMOUS_TRANSACTION;
        v_transacao NUMBER;
        v_parametros VARCHAR2(2000);
        v_existente PLS_INTEGER;
    BEGIN
        IF p_nr_seq_analise IS NULL OR p_nr_id_transacao IS NULL THEN
            RAISE_APPLICATION_ERROR(-20076, 'Análise e transação são obrigatórias.');
        END IF;
        SELECT COUNT(*) INTO v_existente
          FROM pls_analise_conta_temp
         WHERE nr_id_transacao = p_nr_id_transacao
           AND nr_sequencia = p_nr_seq_analise;
        IF v_existente > 0 THEN
            COMMIT;
            RETURN;
        END IF;
        v_parametros := 'nr_seq_analise=' || TO_CHAR(p_nr_seq_analise)
            || ';situacao_analise_rg.ItemIndex=0;analise_lib_automatic_cb.checked=0;'
            || 'analise_sem_grup_vin_cb.checked=0;ie_buscar_guias_atend_cb.checked=0;'
            || 'nr_seq_ocorrencia=;ie_tipo_data_rg.ItemIndex=0;'
            || 'ie_pcmso_cb.checked=0;ie_beneficiario_pcmso_cb.checked=0;';
        alimenta_tb_busca_analise_js(
            ds_param_busca_p => v_parametros,
            nm_usuario_p => p_nm_usuario,
            cd_estabelecimento_p => p_cd_estabelecimento,
            nr_id_transacao_p => v_transacao
        );
        UPDATE pls_analise_conta_temp
           SET nr_id_transacao = p_nr_id_transacao
         WHERE nr_id_transacao = v_transacao;
        COMMIT;
    EXCEPTION
        WHEN OTHERS THEN
            ROLLBACK;
            RAISE;
    END anexar_segunda_consulta;

    PROCEDURE anexar_segunda_consulta_lote(
        p_analises IN CLOB,
        p_nm_usuario IN VARCHAR2,
        p_cd_estabelecimento IN NUMBER,
        p_nr_id_transacao IN NUMBER
    ) IS
    BEGIN
        FOR analise IN (
            SELECT DISTINCT dados.nr_seq_analise
              FROM JSON_TABLE(
                       p_analises,
                       '$[*]' COLUMNS (
                           nr_seq_analise NUMBER PATH '$' NULL ON ERROR
                       )
                   ) dados
             WHERE dados.nr_seq_analise IS NOT NULL
             ORDER BY dados.nr_seq_analise
        ) LOOP
            anexar_segunda_consulta(
                analise.nr_seq_analise,
                p_nm_usuario,
                p_cd_estabelecimento,
                p_nr_id_transacao
            );
        END LOOP;
    END anexar_segunda_consulta_lote;


    PROCEDURE obter(
        p_ds_param_busca     IN VARCHAR2,
        p_nm_usuario         IN VARCHAR2,
        p_cd_estabelecimento IN NUMBER,
        p_nr_id_transacao    IN OUT NUMBER,
        c1                   OUT SYS_REFCURSOR
    ) IS
        PRAGMA AUTONOMOUS_TRANSACTION;
        v_filtros          t_filtros_busca;
        v_filtros_resultado interface_auditoria_busca_resultado_pck.t_filtros_resultado;
        v_ie_papel         CHAR(1);
    BEGIN
        normalizar_filtros(p_ds_param_busca, v_filtros);
        IF v_filtros.criterion_sequence IS NOT NULL THEN
            BEGIN
                SELECT criterio.ie_tipo_regra
                  INTO v_filtros.criterion_type
                  FROM interface_criterio_auditoria criterio
                 WHERE criterio.nr_sequencia = v_filtros.criterion_sequence
                   AND criterio.cd_estabelecimento = p_cd_estabelecimento
                   AND criterio.ie_situacao = 'A'
                   AND TRUNC(SYSDATE) >= TRUNC(criterio.dt_inicio_vigencia)
                   AND (criterio.dt_fim_vigencia IS NULL
                        OR TRUNC(SYSDATE) <= TRUNC(criterio.dt_fim_vigencia));
            EXCEPTION
                WHEN NO_DATA_FOUND THEN
                    RAISE_APPLICATION_ERROR(
                        -20075,
                        'Critério inválido, inativo ou fora da vigência.'
                    );
            END;
        END IF;
        adicionar_filtro_prestador(v_filtros, p_cd_estabelecimento);
        obter_papel_efetivo(p_nm_usuario, v_filtros.cd_perfil_ativo, v_ie_papel);
        IF v_filtros.page_only = 'S' THEN
            IF p_nr_id_transacao IS NULL THEN
                RAISE_APPLICATION_ERROR(
                    -20073,
                    'A transação da pesquisa não está mais disponível.'
                );
            END IF;
        ELSE
            carregar_dados_nativos(
                v_filtros,
                p_nm_usuario,
                p_cd_estabelecimento,
                p_nr_id_transacao
            );
        END IF;
        v_filtros_resultado.group_role := v_filtros.group_role;
        v_filtros_resultado.situacao_analise := v_filtros.situacao_analise;
        v_filtros_resultado.date_filter_index := v_filtros.date_filter_index;
        v_filtros_resultado.date_from := v_filtros.date_from;
        v_filtros_resultado.date_to := v_filtros.date_to;
        v_filtros_resultado.provider_protocol := v_filtros.provider_protocol;
        v_filtros_resultado.value_filter := v_filtros.value_filter;
        v_filtros_resultado.value_from := v_filtros.value_from;
        v_filtros_resultado.value_to := v_filtros.value_to;
        v_filtros_resultado.criterion_sequence := v_filtros.criterion_sequence;
        v_filtros_resultado.criterion_type := v_filtros.criterion_type;
        v_filtros_resultado.page_number := v_filtros.page_number;
        v_filtros_resultado.page_size := v_filtros.page_size;
        v_filtros_resultado.sort_criteria := v_filtros.sort_criteria;
        interface_auditoria_busca_resultado_pck.abrir_cursor_resultado(
            p_ds_param_busca,
            p_cd_estabelecimento,
            v_ie_papel,
            p_nr_id_transacao,
            v_filtros_resultado,
            c1
        );
    END obter;
END interface_auditoria_busca_listagem_pck;
/
