/* Implementação da busca de auditorias que depende da carga nativa do Tasy. */
CREATE OR REPLACE PACKAGE interface_auditoria_busca_listagem_pck AS
    PROCEDURE obter(
        p_ds_param_busca     IN VARCHAR2,
        p_nm_usuario         IN VARCHAR2,
        p_cd_estabelecimento IN NUMBER,
        p_nr_id_transacao    IN OUT NUMBER,
        c1                   OUT SYS_REFCURSOR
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
        value_filter         VARCHAR2(40),
        value_from           NUMBER,
        value_to             NUMBER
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
           AND p_filtros.group_role NOT IN ('G', 'E', 'M', 'N', 'O') THEN
            RAISE_APPLICATION_ERROR(-20071, 'Papel do grupo inválido para a pesquisa.');
        END IF;
        p_filtros.situacao_analise := 0;
        p_filtros.date_from := NULL;
        p_filtros.date_to := NULL;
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

        remover_parametro(p_filtros.ds_param_busca_nativa, 'valor_filtro');
        remover_parametro(p_filtros.ds_param_busca_nativa, 'valor_de');
        remover_parametro(p_filtros.ds_param_busca_nativa, 'valor_ate');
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

    PROCEDURE obter_papel_perfil(
        p_nm_usuario IN VARCHAR2,
        p_cd_perfil  IN NUMBER,
        p_ie_papel   OUT CHAR
    ) IS
    BEGIN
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
            -- Perfil não configurado fica sem papel/grupos; não recebe privilégio de Gestão.
            p_ie_papel := NULL;
    END obter_papel_perfil;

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

    PROCEDURE abrir_cursor_resultado(
        p_ds_param_busca     IN VARCHAR2,
        p_cd_estabelecimento IN NUMBER,
        p_ie_papel           IN CHAR,
        p_nr_id_transacao    IN NUMBER,
        p_filtros            IN t_filtros_busca,
        c1                   OUT SYS_REFCURSOR
    ) IS
        v_situacao_analise  PLS_INTEGER := p_filtros.situacao_analise;
        v_date_filter_index PLS_INTEGER := p_filtros.date_filter_index;
        v_date_from         DATE := p_filtros.date_from;
        v_date_to           DATE := p_filtros.date_to;
        v_valor_filtro      VARCHAR2(40) := p_filtros.value_filter;
        v_valor_de          NUMBER := p_filtros.value_from;
        v_valor_ate         NUMBER := p_filtros.value_to;
        v_papel_grupo       VARCHAR2(10) := p_filtros.group_role;
    BEGIN
        OPEN c1 FOR
            WITH grupos_permitidos AS (
                SELECT grupo.nr_sequencia
                  FROM pls_grupo_auditor grupo
                  JOIN pls_classif_grupo_auditor classificacao_core
                    ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
                   AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
                   AND classificacao_core.ie_situacao = 'A'
                  JOIN interface_classificacao_grupo_auditor classificacao
                    ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
                   AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
                   AND classificacao.ie_situacao = 'A'
                 WHERE grupo.cd_estabelecimento = p_cd_estabelecimento
                   AND grupo.ie_situacao = 'A'
            ),
            grupos_com_papel AS (
                SELECT configuracao.nr_seq_grupo_auditor AS nr_sequencia
                  FROM interface_grupo_auditor_config configuracao
                  JOIN grupos_permitidos grupo
                    ON grupo.nr_sequencia = configuracao.nr_seq_grupo_auditor
                 WHERE configuracao.cd_estabelecimento = p_cd_estabelecimento
                   AND configuracao.ie_situacao = 'A'
                   AND configuracao.ie_papel = v_papel_grupo
            ),
            auditorias_transacao AS (
                SELECT DISTINCT nr_sequencia
                  FROM pls_analise_conta_temp
                 WHERE nr_id_transacao = p_nr_id_transacao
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
                       NVL(SUM(vl_liberado), 0) AS vl_liberado_interface
                  FROM valores_itens
                 GROUP BY nr_seq_analise
            ),
            auditorias_classificadas AS (
                SELECT a.*,
                       b.nm_auditor_atual,
                       b.nr_seq_grupo AS nr_seq_grupo_atual,
                       b.dt_inicio_analise,
                       b.dt_final_analise,
                       b.nr_seq_ordem AS nr_seq_ordem_atual,
                       pa.dt_liberacao_analise,
                       NVL(totais.vl_calculado_interface, 0) AS vl_calculado_interface,
                       NVL(totais.vl_glosa_interface, 0) AS vl_glosa_interface,
                       NVL(totais.vl_liberado_interface, 0) AS vl_liberado_interface,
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
                  LEFT JOIN pls_analise_conta pa
                    ON pa.nr_sequencia = a.nr_sequencia
                  LEFT JOIN totais_analise totais
                    ON totais.nr_seq_analise = a.nr_sequencia
                  LEFT JOIN pls_auditoria_conta_grupo b
                    ON b.nr_seq_analise = a.nr_sequencia
                   AND b.nr_seq_grupo = a.nr_seq_grupo_auditor
                   AND b.nr_sequencia = (
                       SELECT MAX(grupo_atual.nr_sequencia)
                         FROM pls_auditoria_conta_grupo grupo_atual
                        WHERE grupo_atual.nr_seq_analise = a.nr_sequencia
                          AND grupo_atual.nr_seq_grupo = a.nr_seq_grupo_auditor
                   )
                 WHERE a.nr_id_transacao = p_nr_id_transacao
            )
            SELECT a.nr_sequencia AS analise,
                   SUBSTR(obter_nome_usuario(a.nm_auditor_atual), 1, 255) AS responsavel,
                   a.nr_seq_lote_protocolo AS lote,
                   SUBSTR(obter_valor_dominio(1746, a.ie_tipo_guia), 1, 255) AS tipo,
                   SUBSTR(pls_obter_nome_grupo_auditor(a.nr_seq_grupo_atual), 1, 255) AS grupo_resp,
                   pls_obter_dados_prestador(a.nr_seq_prestador, 'N') AS prestador,
                   a.nm_cooperativa AS cooperativa,
                   a.ds_origem_analise AS intercambio,
                   a.dt_analise AS dt_recebimento,
                   a.dt_inicio_analise AS dt_inicio,
                   a.dt_liberacao_analise AS dt_fim,
                   a.ds_vl_apresentado AS vl_original,
                   a.vl_calculado_interface AS vl_calculado,
                   a.vl_glosa_interface AS vl_glosa,
                   a.vl_liberado_interface AS vl_final,
                   CASE a.tipo_situacao
                       WHEN 'SITUACAO_ANALISE' THEN SUBSTR(obter_valor_dominio(3783, a.ie_status), 1, 255)
                       WHEN 'AUDITORIA_TECNICA_FINALIZADA' THEN 'Auditoria técnica finalizada'
                       ELSE 'Em etapa anterior à auditoria técnica'
                   END AS situacao,
                   a.tipo_situacao,
                   a.nr_seq_protocolo AS protocolo_lote,
                   a.cd_guia AS guia_operadora,
                   a.nm_segurado AS beneficiario,
                   (SELECT MAX(carteira.cd_usuario_plano)
                           KEEP (DENSE_RANK FIRST ORDER BY carteira.ie_situacao,
                                                        carteira.dt_inicio_vigencia DESC,
                                                        carteira.nr_sequencia DESC)
                      FROM pls_segurado_carteira carteira
                     WHERE carteira.nr_seq_segurado = a.nr_seq_segurado) AS card_number,
                   a.dt_analise AS dt_inicio_auditoria,
                   CASE
                       WHEN UPPER(SUBSTR(obter_valor_dominio(1746, a.ie_tipo_guia), 1, 255)) LIKE '%INTERNA%'
                           THEN 'CONTA DE INTERNAÇÃO'
                       ELSE 'CONTA AMBULATORIAL'
                   END AS tipo_conta,
                   a.dt_prazo_analise AS dt_prazo,
                   (SELECT MAX(prestador.cd_prestador)
                      FROM pls_prestador prestador
                     WHERE prestador.nr_sequencia = a.nr_seq_prestador) AS cd_prestador
              FROM auditorias_classificadas a
             WHERE (
                    (INSTR(p_ds_param_busca, 'ds_status=') = 0
                     AND INSTR(p_ds_param_busca, 'ie_tipo_situacao=') = 0)
                    OR (INSTR(p_ds_param_busca, 'ds_status=') > 0
                        AND a.tipo_situacao = 'SITUACAO_ANALISE'
                        AND INSTR(p_ds_param_busca, '''' || a.ie_status || '''') > 0)
                    OR (INSTR(p_ds_param_busca, 'AUDITORIA_TECNICA_FINALIZADA') > 0
                        AND a.tipo_situacao = 'AUDITORIA_TECNICA_FINALIZADA')
                    OR (INSTR(p_ds_param_busca, 'ETAPA_ANTERIOR_AUDITORIA_TECNICA') > 0
                        AND a.tipo_situacao = 'ETAPA_ANTERIOR_AUDITORIA_TECNICA')
             )
               AND (v_valor_filtro IS NULL
                    OR v_valor_filtro NOT IN ('calculatedValue', 'discountedValue', 'releasedValue')
                    OR v_valor_de IS NULL
                    OR CASE v_valor_filtro
                           WHEN 'calculatedValue' THEN a.vl_calculado_interface
                           WHEN 'discountedValue' THEN a.vl_glosa_interface
                           WHEN 'releasedValue' THEN a.vl_liberado_interface
                       END >= v_valor_de)
               AND (v_valor_filtro IS NULL
                    OR v_valor_filtro NOT IN ('calculatedValue', 'discountedValue', 'releasedValue')
                    OR v_valor_ate IS NULL
                    OR CASE v_valor_filtro
                           WHEN 'calculatedValue' THEN a.vl_calculado_interface
                           WHEN 'discountedValue' THEN a.vl_glosa_interface
                           WHEN 'releasedValue' THEN a.vl_liberado_interface
                       END <= v_valor_ate)
               AND (
                    v_situacao_analise IN (1, 2)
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
               AND (v_papel_grupo IS NULL
                    OR (v_papel_grupo = 'N' AND a.nr_seq_grupo_atual IS NULL)
                    OR (v_papel_grupo = 'O'
                        AND a.nr_seq_grupo_atual IS NOT NULL
                        AND NOT EXISTS (
                            SELECT 1
                              FROM pls_grupo_auditor grupo_configurado
                              JOIN pls_classif_grupo_auditor classificacao_core
                                ON classificacao_core.nr_sequencia = grupo_configurado.nr_seq_classificacao
                               AND classificacao_core.cd_estabelecimento = grupo_configurado.cd_estabelecimento
                               AND classificacao_core.ie_situacao = 'A'
                              JOIN interface_classificacao_grupo_auditor classificacao
                                ON classificacao.nr_seq_classificacao = grupo_configurado.nr_seq_classificacao
                               AND classificacao.cd_estabelecimento = grupo_configurado.cd_estabelecimento
                               AND classificacao.ie_situacao = 'A'
                              JOIN interface_grupo_auditor_config configuracao
                                ON configuracao.nr_seq_grupo_auditor = grupo_configurado.nr_sequencia
                               AND configuracao.nr_seq_classificacao = grupo_configurado.nr_seq_classificacao
                               AND configuracao.cd_estabelecimento = grupo_configurado.cd_estabelecimento
                               AND configuracao.ie_situacao = 'A'
                             WHERE grupo_configurado.nr_sequencia = a.nr_seq_grupo_atual
                               AND grupo_configurado.cd_estabelecimento = p_cd_estabelecimento
                               AND grupo_configurado.ie_situacao = 'A'
                        ))
                    OR (v_papel_grupo IN ('G', 'E', 'M') AND a.nr_seq_grupo_atual IN (
                        SELECT nr_sequencia FROM grupos_com_papel
                    )))
               AND (p_ie_papel = 'G'
                    OR a.tipo_situacao <> 'ETAPA_ANTERIOR_AUDITORIA_TECNICA')
               -- Aplica o período completo informado após a carga nativa.
               AND (v_date_filter_index IS NULL OR v_date_filter_index <> 5
                    OR v_date_from IS NULL OR a.dt_prazo_analise >= v_date_from)
               AND (v_date_filter_index IS NULL OR v_date_filter_index <> 5
                    OR v_date_to IS NULL OR a.dt_prazo_analise < v_date_to + 1);
    END abrir_cursor_resultado;

    PROCEDURE obter(
        p_ds_param_busca     IN VARCHAR2,
        p_nm_usuario         IN VARCHAR2,
        p_cd_estabelecimento IN NUMBER,
        p_nr_id_transacao    IN OUT NUMBER,
        c1                   OUT SYS_REFCURSOR
    ) IS
        PRAGMA AUTONOMOUS_TRANSACTION;
        v_filtros  t_filtros_busca;
        v_ie_papel CHAR(1);
    BEGIN
        normalizar_filtros(p_ds_param_busca, v_filtros);
        adicionar_filtro_prestador(v_filtros, p_cd_estabelecimento);
        obter_papel_perfil(p_nm_usuario, v_filtros.cd_perfil_ativo, v_ie_papel);
        carregar_dados_nativos(
            v_filtros,
            p_nm_usuario,
            p_cd_estabelecimento,
            p_nr_id_transacao
        );
        abrir_cursor_resultado(
            p_ds_param_busca,
            p_cd_estabelecimento,
            v_ie_papel,
            p_nr_id_transacao,
            v_filtros,
            c1
        );
    END obter;
END interface_auditoria_busca_listagem_pck;
/
