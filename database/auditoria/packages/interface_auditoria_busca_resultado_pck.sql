/* Monta o cursor final para a listagem de auditorias. */
CREATE OR REPLACE PACKAGE interface_auditoria_busca_resultado_pck AS
    TYPE t_filtros_resultado IS RECORD (
        group_role        VARCHAR2(10),
        situacao_analise  PLS_INTEGER,
        date_filter_index PLS_INTEGER,
        date_from         DATE,
        date_to           DATE,
        provider_protocol VARCHAR2(255),
        value_filter      VARCHAR2(40),
        value_from        NUMBER,
        value_to          NUMBER,
        criterion_sequence NUMBER,
        criterion_type     VARCHAR2(1),
        page_number       PLS_INTEGER,
        page_size         PLS_INTEGER,
        sort_criteria     VARCHAR2(2000)
    );

    FUNCTION normalizar_chave_ordenacao(
        p_valor IN VARCHAR2
    ) RETURN VARCHAR2 DETERMINISTIC;

    PROCEDURE abrir_cursor_resultado(
        p_ds_param_busca     IN VARCHAR2,
        p_cd_estabelecimento IN NUMBER,
        p_ie_papel           IN CHAR,
        p_nr_id_transacao    IN NUMBER,
        p_filtros            IN t_filtros_resultado,
        c1                   OUT SYS_REFCURSOR
    );
END interface_auditoria_busca_resultado_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_busca_resultado_pck AS
    FUNCTION obter_expressao_ordenacao(
        p_coluna IN VARCHAR2
    ) RETURN VARCHAR2 IS
        v_expressao VARCHAR2(2000);
    BEGIN
        CASE p_coluna
            WHEN 'status' THEN
                v_expressao := 'NLSSORT(interface_auditoria_busca_resultado_pck.normalizar_chave_ordenacao(CASE resultado.tipo_situacao WHEN ''SITUACAO_ANALISE'' THEN SUBSTR(obter_valor_dominio(3783, resultado.ie_status), 1, 255) WHEN ''AUDITORIA_TECNICA_FINALIZADA'' THEN ''Auditoria técnica finalizada'' ELSE ''Em etapa anterior à auditoria técnica'' END), ''NLS_SORT=BINARY_AI'')';
            WHEN 'auditNumber' THEN v_expressao := 'resultado.analise';
            WHEN 'responsible' THEN
                v_expressao := 'NLSSORT(interface_auditoria_busca_resultado_pck.normalizar_chave_ordenacao(TRIM(SUBSTR(obter_nome_usuario(resultado.nm_auditor_atual), 1, 255))), ''NLS_SORT=BINARY_AI'')';
            WHEN 'batch' THEN v_expressao := 'resultado.lote';
            WHEN 'providerProtocolNumber' THEN
                v_expressao := 'NLSSORT(interface_auditoria_busca_resultado_pck.normalizar_chave_ordenacao(resultado.lote_prestador), ''NLS_SORT=BINARY_AI'')';
            WHEN 'batchProtocol' THEN v_expressao := 'resultado.protocolo_lote';
            WHEN 'operatorGuide' THEN v_expressao := 'resultado.guia_operadora';
            WHEN 'accountType' THEN
                v_expressao := 'NLSSORT(interface_auditoria_busca_resultado_pck.normalizar_chave_ordenacao(CASE WHEN UPPER(SUBSTR(obter_valor_dominio(1746, resultado.ie_tipo_guia), 1, 255)) LIKE ''%INTERNA%'' THEN ''CONTA DE INTERNAÇÃO'' ELSE ''CONTA AMBULATORIAL'' END), ''NLS_SORT=BINARY_AI'')';
            WHEN 'guideType' THEN
                v_expressao := 'NLSSORT(interface_auditoria_busca_resultado_pck.normalizar_chave_ordenacao(SUBSTR(obter_valor_dominio(1746, resultado.ie_tipo_guia), 1, 255)), ''NLS_SORT=BINARY_AI'')';
            WHEN 'group' THEN
                v_expressao := 'NLSSORT(interface_auditoria_busca_resultado_pck.normalizar_chave_ordenacao(SUBSTR(pls_obter_nome_grupo_auditor(resultado.nr_seq_grupo_atual), 1, 255)), ''NLS_SORT=BINARY_AI'')';
            WHEN 'providerCode' THEN
                v_expressao := '(SELECT MAX(prestador.cd_prestador) FROM pls_prestador prestador WHERE prestador.nr_sequencia = resultado.nr_seq_prestador)';
            WHEN 'provider' THEN
                v_expressao := 'NLSSORT(interface_auditoria_busca_resultado_pck.normalizar_chave_ordenacao(TRIM(pls_obter_dados_prestador(resultado.nr_seq_prestador, ''N''))), ''NLS_SORT=BINARY_AI'')';
            WHEN 'beneficiary' THEN
                v_expressao := 'NLSSORT(interface_auditoria_busca_resultado_pck.normalizar_chave_ordenacao(resultado.beneficiario), ''NLS_SORT=BINARY_AI'')';
            WHEN 'cardNumber' THEN
                v_expressao := 'NLSSORT(interface_auditoria_busca_resultado_pck.normalizar_chave_ordenacao((SELECT MAX(carteira.cd_usuario_plano) KEEP (DENSE_RANK FIRST ORDER BY carteira.ie_situacao, carteira.dt_inicio_vigencia DESC, carteira.nr_sequencia DESC) FROM pls_segurado_carteira carteira WHERE carteira.nr_seq_segurado = resultado.nr_seq_segurado)), ''NLS_SORT=BINARY_AI'')';
            WHEN 'receivedDate' THEN v_expressao := 'TRUNC(resultado.dt_recebimento)';
            WHEN 'attendanceDate' THEN v_expressao := 'TRUNC(resultado.dt_atendimento)';
            WHEN 'startDate' THEN v_expressao := 'TRUNC(resultado.dt_inicio)';
            WHEN 'releasedDate' THEN v_expressao := 'TRUNC(resultado.dt_fim)';
            WHEN 'analysisDeadline' THEN v_expressao := 'TRUNC(resultado.dt_prazo)';
            WHEN 'calculatedValue' THEN v_expressao := 'resultado.vl_calculado';
            WHEN 'discountedValue' THEN v_expressao := 'resultado.vl_glosa';
            WHEN 'releasedValue' THEN v_expressao := 'resultado.vl_final';
            WHEN 'analysisOrigin' THEN
                v_expressao := 'NLSSORT(interface_auditoria_busca_resultado_pck.normalizar_chave_ordenacao(resultado.intercambio), ''NLS_SORT=BINARY_AI'')';
            WHEN 'beneficiaryType' THEN
                v_expressao := 'CASE WHEN INSTR(TRANSLATE(LOWER(resultado.intercambio), ''áàâãäéèêëíìîïóòôõöúùûüç'', ''aaaaaeeeeiiiiooooouuuuc''), ''intercambio'') > 0 THEN ''interchange'' END';
            ELSE
                RAISE_APPLICATION_ERROR(-20074, 'Critério de ordenação inválido.');
        END CASE;
        RETURN v_expressao;
    END obter_expressao_ordenacao;

    FUNCTION normalizar_chave_ordenacao(
        p_valor IN VARCHAR2
    ) RETURN VARCHAR2 DETERMINISTIC IS
        v_resultado       VARCHAR2(4000);
        v_parte_numerica  VARCHAR2(255);
        v_parte_significa VARCHAR2(255);
        v_posicao         PLS_INTEGER := 1;
        v_inicio          PLS_INTEGER;
        v_comprimento     PLS_INTEGER := LENGTH(p_valor);
        v_codigo          PLS_INTEGER;
    BEGIN
        IF p_valor IS NULL OR p_valor = UNISTR('\2014') THEN
            RETURN NULL;
        END IF;
        WHILE v_posicao <= v_comprimento LOOP
            v_codigo := ASCII(SUBSTR(p_valor, v_posicao, 1));
            IF v_codigo BETWEEN 48 AND 57 THEN
                v_inicio := v_posicao;
                LOOP
                    EXIT WHEN v_posicao > v_comprimento;
                    v_codigo := ASCII(SUBSTR(p_valor, v_posicao, 1));
                    EXIT WHEN v_codigo NOT BETWEEN 48 AND 57;
                    v_posicao := v_posicao + 1;
                END LOOP;
                v_parte_numerica := SUBSTR(p_valor, v_inicio, v_posicao - v_inicio);
                v_parte_significa := LTRIM(v_parte_numerica, '0');
                IF v_parte_significa IS NULL THEN
                    v_parte_significa := '0';
                END IF;
                v_resultado := v_resultado
                    || LPAD(LENGTH(v_parte_significa), 3, '0')
                    || v_parte_significa;
            ELSE
                v_resultado := v_resultado || SUBSTR(p_valor, v_posicao, 1);
                v_posicao := v_posicao + 1;
            END IF;
        END LOOP;
        RETURN v_resultado;
    END normalizar_chave_ordenacao;

    PROCEDURE montar_ordenacao(
        v_sort_criteria IN VARCHAR2,
        v_sort_order OUT VARCHAR2,
        v_requer_totais IN OUT BOOLEAN
    ) IS
        v_sort_token        VARCHAR2(100);
        v_sort_column       VARCHAR2(50);
        v_sort_direction    VARCHAR2(4);
        v_sort_expression   VARCHAR2(2000);
        v_sort_separator    PLS_INTEGER;
        v_sort_count        PLS_INTEGER;
    BEGIN
        IF v_sort_criteria IS NOT NULL THEN
            v_sort_count := REGEXP_COUNT(v_sort_criteria, ',') + 1;
            FOR v_index IN 1..v_sort_count LOOP
                v_sort_token := REGEXP_SUBSTR(v_sort_criteria, '[^,]+', 1, v_index);
                v_sort_separator := INSTR(v_sort_token, ':');
                IF v_sort_separator < 1 THEN
                    RAISE_APPLICATION_ERROR(-20074, 'Critério de ordenação inválido.');
                END IF;
                v_sort_column := SUBSTR(v_sort_token, 1, v_sort_separator - 1);
                v_sort_direction := SUBSTR(v_sort_token, v_sort_separator + 1);
                IF v_sort_direction NOT IN ('asc', 'desc') THEN
                    RAISE_APPLICATION_ERROR(-20074, 'Direção de ordenação inválida.');
                END IF;
                v_sort_expression := obter_expressao_ordenacao(v_sort_column);
                v_sort_order := v_sort_order
                    || v_sort_expression || ' ' || UPPER(v_sort_direction) || ' NULLS LAST, ';
                IF v_sort_column IN ('calculatedValue', 'discountedValue', 'releasedValue') THEN
                    v_requer_totais := TRUE;
                END IF;
            END LOOP;
        END IF;
    END montar_ordenacao;

    PROCEDURE abrir_cursor_resultado(
        p_ds_param_busca     IN VARCHAR2,
        p_cd_estabelecimento IN NUMBER,
        p_ie_papel           IN CHAR,
        p_nr_id_transacao    IN NUMBER,
        p_filtros            IN t_filtros_resultado,
        c1                   OUT SYS_REFCURSOR
    ) IS
        v_situacao_analise  PLS_INTEGER := p_filtros.situacao_analise;
        v_date_filter_index PLS_INTEGER := p_filtros.date_filter_index;
        v_date_from         DATE := p_filtros.date_from;
        v_date_to           DATE := p_filtros.date_to;
        v_provider_protocol VARCHAR2(255) := p_filtros.provider_protocol;
        v_valor_filtro      VARCHAR2(40) := p_filtros.value_filter;
        v_valor_de          NUMBER := p_filtros.value_from;
        v_valor_ate         NUMBER := p_filtros.value_to;
        v_criterion_sequence NUMBER := p_filtros.criterion_sequence;
        v_criterion_type     VARCHAR2(1) := p_filtros.criterion_type;
        v_papel_grupo       VARCHAR2(10) := p_filtros.group_role;
        v_page_number       PLS_INTEGER := p_filtros.page_number;
        v_page_size         PLS_INTEGER := p_filtros.page_size;
        v_sort_criteria     VARCHAR2(2000) := p_filtros.sort_criteria;
        v_sort_order        VARCHAR2(32767);
        v_requer_totais     BOOLEAN := FALSE;
        v_totais_projection VARCHAR2(1000);
        v_totais_join       VARCHAR2(500);
        v_value_predicate   VARCHAR2(2000);
        v_criterion_predicate VARCHAR2(8000);
        v_final_totals_join VARCHAR2(500);
        v_calculated_value  VARCHAR2(100);
        v_discounted_value  VARCHAR2(100);
        v_released_value    VARCHAR2(100);
        v_sql               VARCHAR2(32767);
    BEGIN
        IF v_valor_filtro IN ('calculatedValue', 'discountedValue', 'releasedValue')
           AND (v_valor_de IS NOT NULL OR v_valor_ate IS NOT NULL) THEN
            v_requer_totais := TRUE;
        END IF;
        montar_ordenacao(v_sort_criteria, v_sort_order, v_requer_totais);
        IF v_criterion_sequence IS NOT NULL THEN
            IF v_criterion_type = 'V' THEN
                v_requer_totais := TRUE;
                v_criterion_predicate := q'~
               AND EXISTS (
                    SELECT 1
                      FROM interface_criterio_auditoria criterio
                     WHERE criterio.nr_sequencia = p.criterion_sequence
                       AND criterio.cd_estabelecimento = p.cd_estabelecimento
                       AND criterio.ie_situacao = 'A'
                       AND TRUNC(SYSDATE) >= TRUNC(criterio.dt_inicio_vigencia)
                       AND (criterio.dt_fim_vigencia IS NULL
                            OR TRUNC(SYSDATE) <= TRUNC(criterio.dt_fim_vigencia))
                       AND CASE criterio.ie_tipo_valor
                               WHEN 'C' THEN totais.vl_calculado_criterio
                               WHEN 'L' THEN totais.vl_liberado_criterio
                           END IS NOT NULL
                       AND (
                           (criterio.ie_operador = 'LT'
                            AND CASE criterio.ie_tipo_valor WHEN 'C' THEN totais.vl_calculado_criterio WHEN 'L' THEN totais.vl_liberado_criterio END < criterio.vl_minimo)
                           OR (criterio.ie_operador = 'EQ'
                               AND CASE criterio.ie_tipo_valor WHEN 'C' THEN totais.vl_calculado_criterio WHEN 'L' THEN totais.vl_liberado_criterio END = criterio.vl_minimo)
                           OR (criterio.ie_operador = 'GT'
                               AND CASE criterio.ie_tipo_valor WHEN 'C' THEN totais.vl_calculado_criterio WHEN 'L' THEN totais.vl_liberado_criterio END > criterio.vl_minimo)
                           OR (criterio.ie_operador = 'BT'
                               AND CASE criterio.ie_tipo_valor WHEN 'C' THEN totais.vl_calculado_criterio WHEN 'L' THEN totais.vl_liberado_criterio END BETWEEN criterio.vl_minimo AND criterio.vl_maximo)
                       )
               )
                ~';
            ELSIF v_criterion_type = 'P' THEN
                v_criterion_predicate := q'~
               AND EXISTS (
                    SELECT 1
                      FROM interface_criterio_auditoria criterio
                     WHERE criterio.nr_sequencia = p.criterion_sequence
                       AND criterio.cd_estabelecimento = p.cd_estabelecimento
                       AND criterio.ie_situacao = 'A'
                       AND TRUNC(SYSDATE) >= TRUNC(criterio.dt_inicio_vigencia)
                       AND (criterio.dt_fim_vigencia IS NULL
                            OR TRUNC(SYSDATE) <= TRUNC(criterio.dt_fim_vigencia))
                       AND EXISTS (
                           SELECT 1
                             FROM pls_conta conta
                             JOIN pls_conta_proc procedimento
                               ON procedimento.nr_seq_conta = conta.nr_sequencia
                             JOIN interface_criterio_auditoria_procedimento selecionado
                               ON selecionado.nr_seq_criterio = criterio.nr_sequencia
                              AND selecionado.ie_origem_proced = procedimento.ie_origem_proced
                              AND selecionado.cd_procedimento = procedimento.cd_procedimento
                            WHERE conta.nr_seq_analise = a.nr_sequencia
                       )
                       AND (
                           criterio.ie_logica_procedimento = 'O'
                           OR (
                               criterio.ie_logica_procedimento = 'E'
                               AND (
                                   SELECT COUNT(*)
                                     FROM interface_criterio_auditoria_procedimento requerido
                                    WHERE requerido.nr_seq_criterio = criterio.nr_sequencia
                               ) = (
                                   SELECT COUNT(DISTINCT correspondencia.nr_sequencia)
                                     FROM pls_conta conta_correspondencia
                                     JOIN pls_conta_proc proc_correspondencia
                                       ON proc_correspondencia.nr_seq_conta = conta_correspondencia.nr_sequencia
                                     JOIN interface_criterio_auditoria_procedimento correspondencia
                                       ON correspondencia.nr_seq_criterio = criterio.nr_sequencia
                                      AND correspondencia.ie_origem_proced = proc_correspondencia.ie_origem_proced
                                      AND correspondencia.cd_procedimento = proc_correspondencia.cd_procedimento
                                    WHERE conta_correspondencia.nr_seq_analise = a.nr_sequencia
                               )
                           )
                       )
               )
                ~';
            ELSE
                RAISE_APPLICATION_ERROR(-20075, 'Tipo de regra do critério inválido.');
            END IF;
        END IF;
        v_sort_order := v_sort_order || 'resultado.analise DESC, resultado.sort_key DESC';

        IF v_requer_totais THEN
            v_totais_projection := ', NVL(totais.vl_calculado_interface, 0) AS vl_calculado'
                || ', NVL(totais.vl_glosa_interface, 0) AS vl_glosa'
                || ', NVL(totais.vl_liberado_interface, 0) AS vl_final';
            v_totais_join := 'LEFT JOIN totais_analise totais ON totais.nr_seq_analise = a.nr_sequencia';
            v_value_predicate := q'~
               AND (p.value_filter IS NULL
                    OR p.value_filter NOT IN ('calculatedValue', 'discountedValue', 'releasedValue')
                    OR p.value_from IS NULL
                    OR CASE p.value_filter
                           WHEN 'calculatedValue' THEN NVL(totais.vl_calculado_interface, 0)
                           WHEN 'discountedValue' THEN NVL(totais.vl_glosa_interface, 0)
                           WHEN 'releasedValue' THEN NVL(totais.vl_liberado_interface, 0)
                       END >= p.value_from)
               AND (p.value_filter IS NULL
                    OR p.value_filter NOT IN ('calculatedValue', 'discountedValue', 'releasedValue')
                    OR p.value_to IS NULL
                    OR CASE p.value_filter
                           WHEN 'calculatedValue' THEN NVL(totais.vl_calculado_interface, 0)
                           WHEN 'discountedValue' THEN NVL(totais.vl_glosa_interface, 0)
                           WHEN 'releasedValue' THEN NVL(totais.vl_liberado_interface, 0)
                       END <= p.value_to)
            ~';
            v_calculated_value := 'resultado.vl_calculado';
            v_discounted_value := 'resultado.vl_glosa';
            v_released_value := 'resultado.vl_final';
        ELSE
            v_value_predicate := 'AND 1 = 1';
            v_final_totals_join := 'LEFT JOIN totais_pagina totais_pagina ON totais_pagina.nr_seq_analise = resultado.analise';
            v_calculated_value := 'NVL(totais_pagina.vl_calculado_interface, 0)';
            v_discounted_value := 'NVL(totais_pagina.vl_glosa_interface, 0)';
            v_released_value := 'NVL(totais_pagina.vl_liberado_interface, 0)';
        END IF;

        v_sql := q'~
            WITH parametros AS (
                SELECT :p_cd_estabelecimento AS cd_estabelecimento,
                       :p_ie_papel AS ie_papel,
                       :p_nr_id_transacao AS nr_id_transacao,
                       :p_ds_param_busca AS ds_param_busca,
                       :p_situacao_analise AS situacao_analise,
                       :p_date_filter_index AS date_filter_index,
                       :p_date_from AS date_from,
                       :p_date_to AS date_to,
                       :p_provider_protocol AS provider_protocol,
                       :p_value_filter AS value_filter,
                       :p_value_from AS value_from,
                       :p_value_to AS value_to,
                       :p_group_role AS group_role,
                       :p_criterion_sequence AS criterion_sequence,
                       :p_page_number AS page_number,
                       :p_page_size AS page_size
                  FROM dual
            ),
            grupos_permitidos AS (
                SELECT grupo.nr_sequencia,
                       grupo.nr_seq_classificacao,
                       grupo.cd_estabelecimento
                  FROM pls_grupo_auditor grupo
                  CROSS JOIN parametros p
                  JOIN pls_classif_grupo_auditor classificacao_core
                    ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
                   AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
                   AND classificacao_core.ie_situacao = 'A'
                  JOIN interface_classificacao_grupo_auditor classificacao
                    ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
                   AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
                   AND classificacao.ie_situacao = 'A'
                 WHERE grupo.cd_estabelecimento = p.cd_estabelecimento
                   AND grupo.ie_situacao = 'A'
            ),
            /* Centraliza a elegibilidade das configurações ativas dos grupos. */
            grupos_configurados AS (
                SELECT grupo.nr_sequencia,
                       configuracao.ie_papel
                  FROM grupos_permitidos grupo
                  JOIN interface_grupo_auditor_config configuracao
                    ON configuracao.nr_seq_grupo_auditor = grupo.nr_sequencia
                   AND configuracao.nr_seq_classificacao = grupo.nr_seq_classificacao
                   AND configuracao.cd_estabelecimento = grupo.cd_estabelecimento
                 WHERE configuracao.ie_situacao = 'A'
            ),
            grupos_com_papel AS (
                SELECT configurado.nr_sequencia
                  FROM grupos_configurados configurado
                  CROSS JOIN parametros p
                 WHERE configurado.ie_papel = p.group_role
            ),
            auditorias_transacao AS (
                SELECT DISTINCT nr_sequencia
                  FROM pls_analise_conta_temp auditoria
                  CROSS JOIN parametros p
                 WHERE auditoria.nr_id_transacao = p.nr_id_transacao
            ),
            /* Replica os totais VL_CL, VL_GL e VL_LB de PLS_OBTER_TOTAIS_ANALISE. */
            valores_itens AS (
                SELECT procedimento.nr_seq_analise,
                       procedimento.vl_procedimento AS vl_calculado,
                       procedimento.vl_glosa,
                       procedimento.vl_liberado
                  FROM pls_conta_proc_v procedimento
                  JOIN auditorias_transacao auditoria
                    ON auditoria.nr_sequencia = procedimento.nr_seq_analise
                 WHERE procedimento.nr_seq_conta IS NOT NULL
                   AND procedimento.ie_status NOT IN ('D', 'M')
                UNION ALL
                SELECT material.nr_seq_analise,
                       material.vl_material AS vl_calculado,
                       material.vl_glosa,
                       material.vl_liberado
                  FROM pls_conta_mat_v material
                  JOIN auditorias_transacao auditoria
                    ON auditoria.nr_sequencia = material.nr_seq_analise
                 WHERE material.nr_seq_conta IS NOT NULL
                   AND material.ie_status NOT IN ('D', 'M')
            ),
            totais_analise AS (
                SELECT nr_seq_analise,
                       NVL(SUM(vl_calculado), 0) AS vl_calculado_interface,
                       NVL(SUM(vl_glosa), 0) AS vl_glosa_interface,
                       NVL(SUM(vl_liberado), 0) AS vl_liberado_interface,
                       SUM(vl_calculado) AS vl_calculado_criterio,
                       SUM(vl_liberado) AS vl_liberado_criterio
                  FROM valores_itens
                 GROUP BY nr_seq_analise
            ),
            auditorias_classificadas AS (
                SELECT a.*,
                       ROWIDTOCHAR(a.ROWID) AS interface_rowid,
                       b.nm_auditor_atual,
                       b.nr_seq_grupo AS nr_seq_grupo_atual,
                       b.dt_inicio_analise,
                       b.dt_final_analise,
                       b.nr_seq_ordem AS nr_seq_ordem_atual,
                       pa.dt_liberacao_analise,
                       protocolo.nr_protocolo_prestador AS nr_protocolo_prestador,
                       CASE
                           WHEN b.nr_seq_grupo IN (
                               SELECT nr_sequencia FROM grupos_permitidos
                           ) THEN 'SITUACAO_ANALISE'
                           WHEN b.nr_seq_grupo IS NULL
                            AND NOT EXISTS (
                                SELECT 1
                                  FROM pls_auditoria_conta_grupo b_pendente
                                 WHERE b_pendente.nr_seq_analise = a.nr_sequencia
                                   AND b_pendente.dt_liberacao IS NULL
                            ) THEN 'SITUACAO_ANALISE'
                           WHEN EXISTS (
                               SELECT 1
                                 FROM pls_auditoria_conta_grupo grupo_finalizado
                                WHERE grupo_finalizado.nr_seq_analise = a.nr_sequencia
                                  AND grupo_finalizado.nr_seq_grupo IN (
                                      SELECT nr_sequencia FROM grupos_permitidos
                                  )
                                  AND grupo_finalizado.dt_liberacao IS NOT NULL
                           ) THEN 'AUDITORIA_TECNICA_FINALIZADA'
                           ELSE 'ETAPA_ANTERIOR_AUDITORIA_TECNICA'
                       END AS tipo_situacao
                  FROM pls_analise_conta_temp a
                  CROSS JOIN parametros p
                  LEFT JOIN pls_analise_conta pa
                    ON pa.nr_sequencia = a.nr_sequencia
                  LEFT JOIN pls_protocolo_conta protocolo
                    ON protocolo.nr_sequencia = a.nr_seq_protocolo
                  LEFT JOIN pls_auditoria_conta_grupo b
                    ON b.nr_seq_analise = a.nr_sequencia
                   AND b.nr_seq_grupo = a.nr_seq_grupo_auditor
                   AND b.nr_sequencia = (
                       SELECT MAX(grupo_atual.nr_sequencia)
                         FROM pls_auditoria_conta_grupo grupo_atual
                        WHERE grupo_atual.nr_seq_analise = a.nr_sequencia
                          AND grupo_atual.nr_seq_grupo = a.nr_seq_grupo_auditor
                   )
                 WHERE a.nr_id_transacao = p.nr_id_transacao
            ),
            resultados_base AS (
                SELECT a.nr_sequencia AS analise,
                   a.nm_auditor_atual,
                   a.nr_seq_lote_protocolo AS lote,
                   a.ie_tipo_guia,
                   a.nr_seq_grupo_atual,
                   a.nr_seq_prestador,
                   a.nm_cooperativa AS cooperativa,
                   a.ds_origem_analise AS intercambio,
                   a.dt_analise AS dt_recebimento,
                   a.dt_atendimento AS dt_atendimento,
                   a.dt_inicio_analise AS dt_inicio,
                   a.dt_liberacao_analise AS dt_fim,
                   a.ds_vl_apresentado AS vl_original
                   ~' || v_totais_projection || q'~
                   , a.tipo_situacao,
                   a.ie_status,
                   a.nr_seq_protocolo AS protocolo_lote,
                   a.cd_guia AS guia_operadora,
                   a.nm_segurado AS beneficiario,
                   a.nr_seq_segurado,
                   a.dt_analise AS dt_inicio_auditoria,
                   a.dt_prazo_analise AS dt_prazo,
                    a.nr_protocolo_prestador AS lote_prestador,
                    a.interface_rowid AS sort_key,
                    p.group_role AS search_group_role
              FROM auditorias_classificadas a
              CROSS JOIN parametros p
              ~' || v_totais_join || q'~
             WHERE (
                    (INSTR(p.ds_param_busca, 'ds_status=') = 0
                     AND INSTR(p.ds_param_busca, 'ie_tipo_situacao=') = 0)
                    OR (INSTR(p.ds_param_busca, 'ds_status=') > 0
                        AND a.tipo_situacao = 'SITUACAO_ANALISE'
                        AND INSTR(p.ds_param_busca, '''' || a.ie_status || '''') > 0)
                    OR (INSTR(p.ds_param_busca, 'AUDITORIA_TECNICA_FINALIZADA') > 0
                        AND a.tipo_situacao = 'AUDITORIA_TECNICA_FINALIZADA')
                    OR (INSTR(p.ds_param_busca, 'ETAPA_ANTERIOR_AUDITORIA_TECNICA') > 0
                        AND a.tipo_situacao = 'ETAPA_ANTERIOR_AUDITORIA_TECNICA')
             )
               ~' || v_value_predicate || q'~
               ~' || v_criterion_predicate || q'~
               AND (
                    p.situacao_analise IN (1, 2)
                    OR a.nr_seq_grupo_atual IN (SELECT nr_sequencia FROM grupos_permitidos)
                    OR EXISTS (
                        SELECT 1
                          FROM pls_auditoria_conta_grupo grupo_finalizado
                         WHERE grupo_finalizado.nr_seq_analise = a.nr_sequencia
                           AND grupo_finalizado.nr_seq_grupo IN (
                               SELECT nr_sequencia FROM grupos_permitidos
                           )
                           AND grupo_finalizado.dt_liberacao IS NOT NULL
                           AND (a.nr_seq_grupo_atual IS NULL
                                OR a.nr_seq_ordem_atual > grupo_finalizado.nr_seq_ordem)
                    )
                    OR EXISTS (
                        SELECT 1
                          FROM pls_auditoria_conta_grupo grupo_fluxo
                         WHERE grupo_fluxo.nr_seq_analise = a.nr_sequencia
                           AND grupo_fluxo.nr_seq_grupo IN (
                               SELECT nr_sequencia FROM grupos_permitidos
                           )
                           AND a.nr_seq_ordem_atual <= grupo_fluxo.nr_seq_ordem
                    )
               )
               AND (p.group_role IS NULL
                    OR (p.group_role = 'N' AND a.nr_seq_grupo_atual IS NULL)
                    OR (p.group_role = 'O'
                        AND a.nr_seq_grupo_atual IS NOT NULL
                        AND NOT EXISTS (
                            SELECT 1
                              FROM grupos_configurados grupo_configurado
                             WHERE grupo_configurado.nr_sequencia = a.nr_seq_grupo_atual
                        ))
                    OR (p.group_role IN ('G', 'E', 'M') AND a.nr_seq_grupo_atual IN (
                        SELECT nr_sequencia FROM grupos_com_papel
                    ))
                    OR (p.group_role = 'S' AND (
                        a.nr_seq_grupo_atual IN (SELECT nr_sequencia FROM grupos_com_papel)
                        OR EXISTS (
                            SELECT 1 FROM pls_auditoria_conta_grupo grupo_segunda
                             WHERE grupo_segunda.nr_seq_analise = a.nr_sequencia
                               AND grupo_segunda.nr_seq_grupo IN (SELECT nr_sequencia FROM grupos_com_papel)
                        )
                    )))
               AND (p.ie_papel = 'G'
                    OR p.group_role = 'S'
                    OR a.tipo_situacao <> 'ETAPA_ANTERIOR_AUDITORIA_TECNICA')
               AND (p.provider_protocol IS NULL
                    OR TRIM(a.nr_protocolo_prestador) = TRIM(p.provider_protocol))
               -- Aplica o período completo informado após a carga nativa.
               AND (p.date_filter_index IS NULL OR p.date_filter_index <> 5
                    OR p.date_from IS NULL OR a.dt_prazo_analise >= p.date_from)
               AND (p.date_filter_index IS NULL OR p.date_filter_index <> 5
                    OR p.date_to IS NULL OR a.dt_prazo_analise < p.date_to + 1)
            ),
            resultados_ordenados AS (
                SELECT resultado.*,
                       COUNT(*) OVER () AS total_count,
                       p.page_number AS page_number,
                       p.page_size AS page_size,
                       ROW_NUMBER() OVER (
                           ORDER BY ~' || v_sort_order || q'~
                       ) AS page_row
                  FROM resultados_base resultado
                  CROSS JOIN parametros p
            ),
            resultados_paginados AS (
                SELECT /*+ MATERIALIZE */ *
                  FROM resultados_ordenados
                 WHERE page_size IS NULL
                    OR (page_row > ((page_number - 1) * page_size)
                        AND page_row <= (page_number * page_size))
            ),
            auditorias_paginadas AS (
                SELECT DISTINCT analise
                  FROM resultados_paginados
            ),
            valores_itens_pagina AS (
                SELECT procedimento.nr_seq_analise,
                       procedimento.vl_procedimento AS vl_calculado,
                       procedimento.vl_glosa,
                       procedimento.vl_liberado
                  FROM pls_conta_proc_v procedimento
                  JOIN auditorias_paginadas pagina
                    ON pagina.analise = procedimento.nr_seq_analise
                 WHERE procedimento.nr_seq_conta IS NOT NULL
                   AND procedimento.ie_status NOT IN ('D', 'M')
                UNION ALL
                SELECT material.nr_seq_analise,
                       material.vl_material AS vl_calculado,
                       material.vl_glosa,
                       material.vl_liberado
                  FROM pls_conta_mat_v material
                  JOIN auditorias_paginadas pagina
                    ON pagina.analise = material.nr_seq_analise
                 WHERE material.nr_seq_conta IS NOT NULL
                   AND material.ie_status NOT IN ('D', 'M')
            ),
            totais_pagina AS (
                SELECT nr_seq_analise,
                       NVL(SUM(vl_calculado), 0) AS vl_calculado_interface,
                       NVL(SUM(vl_glosa), 0) AS vl_glosa_interface,
                       NVL(SUM(vl_liberado), 0) AS vl_liberado_interface
                  FROM valores_itens_pagina
                 GROUP BY nr_seq_analise
            )
            SELECT analise,
                   SUBSTR(obter_nome_usuario(resultado.nm_auditor_atual), 1, 255) AS responsavel,
                   lote,
                   SUBSTR(obter_valor_dominio(1746, resultado.ie_tipo_guia), 1, 255) AS tipo,
                   SUBSTR(pls_obter_nome_grupo_auditor(resultado.nr_seq_grupo_atual), 1, 255) AS grupo_resp,
                   pls_obter_dados_prestador(resultado.nr_seq_prestador, 'N') AS prestador,
                   cooperativa,
                   intercambio,
                   dt_recebimento,
                   dt_inicio,
                   dt_fim,
                   vl_original,
                   ~' || v_calculated_value || q'~ AS vl_calculado,
                   ~' || v_discounted_value || q'~ AS vl_glosa,
                   ~' || v_released_value || q'~ AS vl_final,
                   CASE resultado.tipo_situacao
                       WHEN 'SITUACAO_ANALISE' THEN SUBSTR(obter_valor_dominio(3783, resultado.ie_status), 1, 255)
                       WHEN 'AUDITORIA_TECNICA_FINALIZADA' THEN 'Auditoria técnica finalizada'
                       ELSE 'Em etapa anterior à auditoria técnica'
                   END AS situacao,
                   tipo_situacao,
                   protocolo_lote,
                   guia_operadora,
                   beneficiario,
                   (SELECT MAX(carteira.cd_usuario_plano)
                           KEEP (DENSE_RANK FIRST ORDER BY carteira.ie_situacao,
                                                        carteira.dt_inicio_vigencia DESC,
                                                        carteira.nr_sequencia DESC)
                      FROM pls_segurado_carteira carteira
                     WHERE carteira.nr_seq_segurado = resultado.nr_seq_segurado) AS card_number,
                   dt_inicio_auditoria,
                   CASE
                       WHEN UPPER(SUBSTR(obter_valor_dominio(1746, resultado.ie_tipo_guia), 1, 255)) LIKE '%INTERNA%'
                           THEN 'CONTA DE INTERNAÇÃO'
                       ELSE 'CONTA AMBULATORIAL'
                   END AS tipo_conta,
                   dt_prazo,
                   (SELECT MAX(prestador.cd_prestador)
                      FROM pls_prestador prestador
                     WHERE prestador.nr_sequencia = resultado.nr_seq_prestador) AS cd_prestador,
                   lote_prestador,
                   total_count,
                    dt_atendimento
              FROM resultados_paginados resultado
              ~' || v_final_totals_join || q'~
             ORDER BY page_row
        ~';

        OPEN c1 FOR v_sql USING
            p_cd_estabelecimento,
            p_ie_papel,
            p_nr_id_transacao,
            p_ds_param_busca,
            v_situacao_analise,
            v_date_filter_index,
            v_date_from,
            v_date_to,
            v_provider_protocol,
            v_valor_filtro,
            v_valor_de,
            v_valor_ate,
            v_papel_grupo,
            v_criterion_sequence,
            v_page_number,
            v_page_size;
    END abrir_cursor_resultado;
END interface_auditoria_busca_resultado_pck;
/
