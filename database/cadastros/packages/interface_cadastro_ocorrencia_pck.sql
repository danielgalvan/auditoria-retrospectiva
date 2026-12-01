CREATE OR REPLACE PACKAGE interface_cadastro_ocorrencia_pck AS
    PROCEDURE obter_catalogo(
        p_cursor OUT SYS_REFCURSOR
    );

    PROCEDURE obter_duplicidades_protocolo(
        p_nr_seq_ocorrencia IN NUMBER,
        p_cursor            OUT SYS_REFCURSOR
    );

    PROCEDURE obter_regras(
        p_nr_seq_ocorrencia IN NUMBER,
        p_cursor            OUT SYS_REFCURSOR
    );

    PROCEDURE obter_filtros(
        p_nr_seq_ocorrencia IN NUMBER,
        p_nr_seq_regra      IN NUMBER,
        p_cursor            OUT SYS_REFCURSOR
    );

    PROCEDURE obter_itens_filtro(
        p_nr_seq_ocorrencia IN NUMBER,
        p_nr_seq_regra      IN NUMBER,
        p_nr_seq_filtro     IN NUMBER,
        p_cursor            OUT SYS_REFCURSOR
    );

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

    PROCEDURE obter_info_protocolo(
        p_nr_seq_ocorrencia IN NUMBER,
        p_cursor            OUT SYS_REFCURSOR
    );

    PROCEDURE salvar_info_protocolo(
        p_nr_seq_ocorrencia             IN NUMBER,
        p_ds_descricao_tecnica          IN CLOB,
        p_ie_vis_desc_tecnica            IN VARCHAR2,
        p_ds_indicacoes                 IN CLOB,
        p_ie_vis_indicacoes              IN VARCHAR2,
        p_ds_criterios_liberacao        IN CLOB,
        p_ie_vis_criterios_liberacao     IN VARCHAR2,
        p_ds_criterios_remuneracao      IN CLOB,
        p_ie_vis_criterios_remuneracao   IN VARCHAR2,
        p_ds_criterios_intercambio      IN CLOB,
        p_ie_vis_criterios_intercambio   IN VARCHAR2,
        p_ds_referencias                IN CLOB,
        p_ie_vis_referencias             IN VARCHAR2,
        p_nm_usuario                    IN VARCHAR2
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

    PROCEDURE obter_duplicidades_protocolo(
        p_nr_seq_ocorrencia IN NUMBER,
        p_cursor            OUT SYS_REFCURSOR
    ) IS
        v_ocorrencias NUMBER;
    BEGIN
        SELECT COUNT(1)
          INTO v_ocorrencias
          FROM pls_ocorrencia
         WHERE nr_sequencia = p_nr_seq_ocorrencia
           AND ie_situacao = 'A';

        IF v_ocorrencias <> 1 THEN
            RAISE_APPLICATION_ERROR(-20303, 'A ocorrência ativa não foi encontrada no Tasy.');
        END IF;

        OPEN p_cursor FOR
            WITH itens_ocorrencia AS (
                SELECT regra.nr_seq_ocorrencia,
                       'P' ie_tipo_item,
                       UPPER(TRIM(TO_CHAR(item.cd_procedimento))) cd_item,
                       CAST(NULL AS VARCHAR2(100)) cd_estrutura,
                       CAST(NULL AS VARCHAR2(100)) nr_seq_material,
                       SUBSTR(cadastro.ds_procedimento, 1, 255) ds_item
                  FROM pls_oc_cta_combinada regra
                  JOIN pls_oc_cta_filtro filtro
                    ON filtro.nr_seq_oc_cta_comb = regra.nr_sequencia
                   AND filtro.ie_filtro_proc = 'S'
                  JOIN pls_oc_cta_filtro_proc item
                    ON item.nr_seq_oc_cta_filtro = filtro.nr_sequencia
                  LEFT JOIN procedimento cadastro
                    ON cadastro.cd_procedimento = item.cd_procedimento
                   AND cadastro.ie_origem_proced = item.ie_origem_proced
                UNION ALL
                SELECT regra.nr_seq_ocorrencia,
                       'M' ie_tipo_item,
                       UPPER(TRIM(COALESCE(
                           cadastro.cd_material_ops,
                           TO_CHAR(cadastro.cd_material_ops_number),
                           TO_CHAR(cadastro.cd_material)
                       ))) cd_item,
                       UPPER(TRIM(NVL(
                           estrutura.cd_externo,
                           TO_CHAR(estrutura.nr_sequencia)
                       ))) cd_estrutura,
                       UPPER(TRIM(TO_CHAR(item.nr_seq_material))) nr_seq_material,
                       SUBSTR(cadastro.ds_material, 1, 255) ds_item
                  FROM pls_oc_cta_combinada regra
                  JOIN pls_oc_cta_filtro filtro
                    ON filtro.nr_seq_oc_cta_comb = regra.nr_sequencia
                   AND filtro.ie_filtro_mat = 'S'
                  JOIN pls_oc_cta_filtro_mat item
                    ON item.nr_seq_oc_cta_filtro = filtro.nr_sequencia
                  LEFT JOIN pls_estrutura_material estrutura
                    ON estrutura.nr_sequencia = item.nr_seq_estrut_mat
                  LEFT JOIN pls_material cadastro
                    ON cadastro.nr_sequencia = item.nr_seq_material
            )
            SELECT DISTINCT protocolo.nr_sequencia,
                            protocolo.cd_ocorrencia,
                            protocolo.ds_ocorrencia,
                            item_alvo.ie_tipo_item,
                            item_alvo.cd_item,
                            item_alvo.ds_item
              FROM itens_ocorrencia item_alvo
              JOIN itens_ocorrencia item_protocolo
                ON item_protocolo.ie_tipo_item = item_alvo.ie_tipo_item
               AND item_protocolo.cd_item = item_alvo.cd_item
               AND (
                   item_alvo.ie_tipo_item <> 'M'
                   OR (
                       (item_alvo.cd_estrutura IS NULL
                        OR item_protocolo.cd_estrutura IS NULL
                        OR item_alvo.cd_estrutura = item_protocolo.cd_estrutura)
                       AND
                       (item_alvo.nr_seq_material IS NULL
                        OR item_protocolo.nr_seq_material IS NULL
                        OR item_alvo.nr_seq_material = item_protocolo.nr_seq_material)
                   )
               )
              JOIN pls_ocorrencia protocolo
                ON protocolo.nr_sequencia = item_protocolo.nr_seq_ocorrencia
               AND protocolo.ie_situacao = 'A'
              JOIN interface_ocorrencia_config configuracao
                ON configuracao.nr_seq_ocorrencia = protocolo.nr_sequencia
               AND configuracao.ie_tipo_ocorrencia = 'P'
             WHERE item_alvo.nr_seq_ocorrencia = p_nr_seq_ocorrencia
               AND item_protocolo.nr_seq_ocorrencia <> p_nr_seq_ocorrencia
             ORDER BY protocolo.cd_ocorrencia,
                      protocolo.nr_sequencia,
                      item_alvo.ie_tipo_item,
                      item_alvo.cd_item;
    END obter_duplicidades_protocolo;

    PROCEDURE obter_regras(
        p_nr_seq_ocorrencia IN NUMBER,
        p_cursor            OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT nr_sequencia,
                   nm_regra,
                   dt_inicio_vigencia,
                   dt_fim_vigencia,
                   CASE
                       WHEN (dt_inicio_vigencia IS NULL
                             OR TRUNC(dt_inicio_vigencia) <= TRUNC(SYSDATE))
                        AND (dt_fim_vigencia IS NULL
                             OR TRUNC(dt_fim_vigencia) >= TRUNC(SYSDATE))
                       THEN 'S'
                       ELSE 'N'
                   END ie_vigente
              FROM pls_oc_cta_combinada
             WHERE nr_seq_ocorrencia = p_nr_seq_ocorrencia
             ORDER BY dt_inicio_vigencia DESC NULLS LAST,
                      nm_regra;
    END obter_regras;

    PROCEDURE obter_filtros(
        p_nr_seq_ocorrencia IN NUMBER,
        p_nr_seq_regra      IN NUMBER,
        p_cursor            OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT filtro.nr_sequencia,
                   filtro.ie_situacao,
                   filtro.nm_filtro,
                   filtro.ie_filtro_mat,
                   filtro.ie_filtro_proc
              FROM pls_oc_cta_filtro filtro
              JOIN pls_oc_cta_combinada regra
                ON regra.nr_sequencia = filtro.nr_seq_oc_cta_comb
             WHERE regra.nr_seq_ocorrencia = p_nr_seq_ocorrencia
               AND regra.nr_sequencia = p_nr_seq_regra
             ORDER BY filtro.nr_ordem_geral NULLS LAST,
                      filtro.nr_sequencia;
    END obter_filtros;

    PROCEDURE obter_itens_filtro(
        p_nr_seq_ocorrencia IN NUMBER,
        p_nr_seq_regra      IN NUMBER,
        p_nr_seq_filtro     IN NUMBER,
        p_cursor            OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT procedimento.nr_sequencia,
                   'P' ie_tipo_item,
                   TO_CHAR(procedimento.cd_procedimento) cd_procedimento,
                   cadastro_procedimento.ds_procedimento,
                   TO_CHAR(NVL(procedimento.cd_grupo_proc, cadastro_procedimento.cd_grupo_proc)) cd_grupo_proc,
                   grupo_procedimento.ds_grupo_proc,
                   TO_CHAR(procedimento.cd_especialidade) cd_especialidade,
                   especialidade.ds_especialidade,
                   TO_CHAR(procedimento.cd_area_procedimento) cd_area_procedimento,
                   area_procedimento.ds_area_procedimento,
                   TO_CHAR(procedimento.nr_seq_estrutura) cd_estrutura,
                   estrutura.ds_estrutura,
                   CAST(NULL AS VARCHAR2(100)) cd_material,
                   CAST(NULL AS VARCHAR2(255)) ds_material,
                   procedimento.ie_tipo_desp_proc ie_tipo_despesa,
                   SUBSTR(obter_valor_dominio(3796, procedimento.ie_tipo_desp_proc), 1, 255) ds_tipo_despesa,
                   procedimento.ie_consistencia_valor,
                   CASE procedimento.ie_consistencia_valor
                       WHEN 'C' THEN 'Calculado'
                       WHEN 'A' THEN 'Apresentado'
                       WHEN 'P' THEN 'Apresentado'
                       ELSE NULL
                   END ds_tipo_valor,
                   procedimento.vl_minimo_item,
                   procedimento.vl_max_item,
                   procedimento.dt_dia_semana,
                   CASE
                       WHEN procedimento.dt_dia_semana IS NULL THEN 'Todos'
                       ELSE SUBSTR(obter_valor_dominio(3118, TO_CHAR(procedimento.dt_dia_semana)), 1, 255)
                   END ds_dia_semana,
                   procedimento.ie_feriado,
                   CASE procedimento.ie_feriado
                       WHEN 'S' THEN 'Sim'
                       WHEN 'N' THEN 'Não'
                       ELSE 'Todos'
                   END ds_feriado,
                   procedimento.ie_tipo_feriado,
                   CASE
                       WHEN procedimento.ie_tipo_feriado IS NULL THEN 'Todos'
                       ELSE SUBSTR(obter_valor_dominio(3297, procedimento.ie_tipo_feriado), 1, 255)
                   END ds_tipo_feriado,
                   TO_CHAR(procedimento.hr_inicial, 'HH24:MI') hr_inicial,
                   TO_CHAR(procedimento.hr_final, 'HH24:MI') hr_final,
                   procedimento.ie_via_acesso,
                   CASE
                       WHEN procedimento.ie_via_acesso IS NULL THEN 'Todos'
                       ELSE SUBSTR(obter_valor_dominio(1268, procedimento.ie_via_acesso), 1, 255)
                   END ds_via_acesso,
                   procedimento.ie_prestador_alto_custo,
                   CASE procedimento.ie_prestador_alto_custo
                       WHEN 'S' THEN 'Sim'
                       WHEN 'N' THEN 'Não'
                       ELSE 'Todos'
                   END ds_prestador_alto_custo,
                   procedimento.tp_rede_min,
                   CASE
                       WHEN procedimento.tp_rede_min IS NULL THEN 'Todos'
                       ELSE SUBSTR(obter_valor_dominio(3259, TO_CHAR(procedimento.tp_rede_min)), 1, 255)
                   END ds_tipo_rede,
                   procedimento.cd_dente,
                   CASE
                       WHEN procedimento.cd_dente IS NULL THEN 'Todos'
                       ELSE SUBSTR(obter_valor_dominio(8754, procedimento.cd_dente), 1, 255)
                   END ds_dente,
                   procedimento.cd_face_dente,
                   CASE
                       WHEN procedimento.cd_face_dente IS NULL THEN 'Todos'
                       ELSE SUBSTR(obter_valor_dominio(5099, procedimento.cd_face_dente), 1, 255)
                   END ds_face_dente,
                   procedimento.cd_regiao_boca,
                   CASE
                       WHEN procedimento.cd_regiao_boca IS NULL THEN 'Todos'
                       ELSE SUBSTR(obter_valor_dominio(10894, procedimento.cd_regiao_boca), 1, 255)
                   END ds_regiao_boca,
                   procedimento.ie_tecnica_utilizada,
                   CASE
                       WHEN procedimento.ie_tecnica_utilizada IS NULL THEN 'Todos'
                       ELSE SUBSTR(obter_valor_dominio(1834, procedimento.ie_tecnica_utilizada), 1, 255)
                   END ds_tecnica_utilizada,
                   procedimento.ie_acres_urg_emer,
                   CASE procedimento.ie_acres_urg_emer
                       WHEN 'S' THEN 'Sim'
                       WHEN 'N' THEN 'Não'
                       WHEN 'T' THEN 'Todos'
                       ELSE 'Todos'
                   END ds_acres_urg_emer,
                   TO_CHAR(procedimento.nr_seq_grupo_rec) nr_seq_grupo_rec,
                   grupo_receita.ds_grupo_receita,
                   TO_CHAR(procedimento.nr_seq_grupo_servico) nr_seq_grupo_servico,
                   grupo_servico.ds_grupo,
                   CAST(NULL AS VARCHAR2(1)) ie_valor_unitario,
                   CAST(NULL AS VARCHAR2(20)) ds_valor_unitario,
                   CAST(NULL AS VARCHAR2(100)) id_pacote_ptu,
                   CAST(NULL AS VARCHAR2(20)) ds_pacote_ptu,
                   CAST(NULL AS VARCHAR2(30)) nr_seq_material,
                   CAST(NULL AS VARCHAR2(255)) ds_grupo_material,
                   CAST(NULL AS VARCHAR2(255)) ds_tipo_prestador_fornecedor,
                   CAST(NULL AS VARCHAR2(255)) ds_tipo_relacao_prestador_fornecedor,
                   CAST(NULL AS VARCHAR2(255)) ds_material_tuss
              FROM pls_oc_cta_filtro_proc procedimento
              JOIN pls_oc_cta_filtro filtro
                ON filtro.nr_sequencia = procedimento.nr_seq_oc_cta_filtro
              JOIN pls_oc_cta_combinada regra
                ON regra.nr_sequencia = filtro.nr_seq_oc_cta_comb
              LEFT JOIN procedimento cadastro_procedimento
                ON cadastro_procedimento.cd_procedimento = procedimento.cd_procedimento
               AND cadastro_procedimento.ie_origem_proced = procedimento.ie_origem_proced
              LEFT JOIN grupo_proc grupo_procedimento
                ON grupo_procedimento.cd_grupo_proc = NVL(procedimento.cd_grupo_proc, cadastro_procedimento.cd_grupo_proc)
              LEFT JOIN especialidade_proc especialidade
                ON especialidade.cd_especialidade = procedimento.cd_especialidade
              LEFT JOIN area_procedimento
                ON area_procedimento.cd_area_procedimento = procedimento.cd_area_procedimento
              LEFT JOIN pls_ocorrencia_estrutura estrutura
                ON estrutura.nr_sequencia = procedimento.nr_seq_estrutura
              LEFT JOIN grupo_receita
                ON grupo_receita.nr_sequencia = procedimento.nr_seq_grupo_rec
              LEFT JOIN pls_preco_grupo_servico grupo_servico
                ON grupo_servico.nr_sequencia = procedimento.nr_seq_grupo_servico
             WHERE regra.nr_seq_ocorrencia = p_nr_seq_ocorrencia
               AND regra.nr_sequencia = p_nr_seq_regra
               AND filtro.nr_sequencia = p_nr_seq_filtro
               AND filtro.ie_filtro_proc = 'S'
            UNION ALL
            SELECT material.nr_sequencia,
                   'M' ie_tipo_item,
                   CAST(NULL AS VARCHAR2(100)) cd_procedimento,
                   CAST(NULL AS VARCHAR2(255)) ds_procedimento,
                   CAST(NULL AS VARCHAR2(100)) cd_grupo_proc,
                   CAST(NULL AS VARCHAR2(255)) ds_grupo_proc,
                   CAST(NULL AS VARCHAR2(100)) cd_especialidade,
                   CAST(NULL AS VARCHAR2(255)) ds_especialidade,
                   CAST(NULL AS VARCHAR2(100)) cd_area_procedimento,
                   CAST(NULL AS VARCHAR2(255)) ds_area_procedimento,
                   NVL(estrutura.cd_externo, TO_CHAR(estrutura.nr_sequencia)) cd_estrutura,
                   estrutura.ds_estrutura,
                   COALESCE(
                       cadastro_material.cd_material_ops,
                       TO_CHAR(cadastro_material.cd_material_ops_number),
                       TO_CHAR(cadastro_material.cd_material)
                   ) cd_material,
                   cadastro_material.ds_material,
                   material.ie_tipo_despesa_mat ie_tipo_despesa,
                   SUBSTR(obter_valor_dominio(1854, material.ie_tipo_despesa_mat), 1, 255) ds_tipo_despesa,
                   material.ie_consistencia_valor,
                   CASE material.ie_consistencia_valor
                       WHEN 'C' THEN 'Calculado'
                       WHEN 'A' THEN 'Apresentado'
                       WHEN 'P' THEN 'Apresentado'
                       ELSE NULL
                   END ds_tipo_valor,
                   material.vl_minimo_item,
                   material.vl_max_item,
                   material.dt_dia_semana,
                   CASE
                       WHEN material.dt_dia_semana IS NULL THEN 'Todos'
                       ELSE SUBSTR(obter_valor_dominio(3118, TO_CHAR(material.dt_dia_semana)), 1, 255)
                   END ds_dia_semana,
                   material.ie_feriado,
                   CASE material.ie_feriado
                       WHEN 'S' THEN 'Sim'
                       WHEN 'N' THEN 'Não'
                       ELSE 'Todos'
                   END ds_feriado,
                   material.ie_tipo_feriado,
                   CASE
                       WHEN material.ie_tipo_feriado IS NULL THEN 'Todos'
                       ELSE SUBSTR(obter_valor_dominio(3297, material.ie_tipo_feriado), 1, 255)
                   END ds_tipo_feriado,
                   TO_CHAR(material.hr_inicial, 'HH24:MI') hr_inicial,
                   TO_CHAR(material.hr_final, 'HH24:MI') hr_final,
                   CAST(NULL AS VARCHAR2(20)) ie_via_acesso,
                   CAST(NULL AS VARCHAR2(255)) ds_via_acesso,
                   material.ie_prestador_alto_custo,
                   CASE material.ie_prestador_alto_custo
                       WHEN 'S' THEN 'Sim'
                       WHEN 'N' THEN 'Não'
                       ELSE 'Todos'
                   END ds_prestador_alto_custo,
                   CAST(NULL AS NUMBER) tp_rede_min,
                   CAST(NULL AS VARCHAR2(255)) ds_tipo_rede,
                   CAST(NULL AS VARCHAR2(20)) cd_dente,
                   CAST(NULL AS VARCHAR2(255)) ds_dente,
                   CAST(NULL AS VARCHAR2(20)) cd_face_dente,
                   CAST(NULL AS VARCHAR2(255)) ds_face_dente,
                   CAST(NULL AS VARCHAR2(20)) cd_regiao_boca,
                   CAST(NULL AS VARCHAR2(255)) ds_regiao_boca,
                   CAST(NULL AS VARCHAR2(20)) ie_tecnica_utilizada,
                   CAST(NULL AS VARCHAR2(255)) ds_tecnica_utilizada,
                   material.ie_acres_urg_emer,
                   CASE material.ie_acres_urg_emer
                       WHEN 'S' THEN 'Sim'
                       WHEN 'N' THEN 'Não'
                       WHEN 'T' THEN 'Todos'
                       ELSE 'Todos'
                   END ds_acres_urg_emer,
                   CAST(NULL AS VARCHAR2(100)) nr_seq_grupo_rec,
                   CAST(NULL AS VARCHAR2(255)) ds_grupo_receita,
                   CAST(NULL AS VARCHAR2(100)) nr_seq_grupo_servico,
                   CAST(NULL AS VARCHAR2(255)) ds_grupo_servico,
                   material.ie_valor_unitario,
                   CASE material.ie_valor_unitario
                       WHEN 'S' THEN 'Sim'
                       WHEN 'N' THEN 'Não'
                       ELSE 'Todos'
                   END ds_valor_unitario,
                   material.id_pacote_ptu,
                   CASE material.id_pacote_ptu
                       WHEN 'S' THEN 'Sim'
                       WHEN 'N' THEN 'Não'
                       ELSE 'Todos'
                   END ds_pacote_ptu,
                   TO_CHAR(material.nr_seq_material) nr_seq_material,
                   grupo_material.ds_grupo ds_grupo_material,
                   tipo_prestador.ds_tipo_prestador ds_tipo_prestador_fornecedor,
                   SUBSTR(obter_valor_dominio(1668, material.ie_tipo_relacao), 1, 255) ds_tipo_relacao_prestador_fornecedor,
                   CASE material.ie_material_tuss
                       WHEN 'PC' THEN 'Material possui conversão TUSS'
                       WHEN 'NP' THEN 'Material não possui conversão TUSS'
                       ELSE 'Não se aplica'
                   END ds_material_tuss
              FROM pls_oc_cta_filtro_mat material
              JOIN pls_oc_cta_filtro filtro
                ON filtro.nr_sequencia = material.nr_seq_oc_cta_filtro
              JOIN pls_oc_cta_combinada regra
                ON regra.nr_sequencia = filtro.nr_seq_oc_cta_comb
              LEFT JOIN pls_estrutura_material estrutura
                ON estrutura.nr_sequencia = material.nr_seq_estrut_mat
              LEFT JOIN pls_material cadastro_material
                ON cadastro_material.nr_sequencia = material.nr_seq_material
              LEFT JOIN pls_preco_grupo_material grupo_material
                ON grupo_material.nr_sequencia = material.nr_seq_grupo_material
              LEFT JOIN pls_tipo_prestador tipo_prestador
                ON tipo_prestador.nr_sequencia = material.nr_seq_tipo_prestador
             WHERE regra.nr_seq_ocorrencia = p_nr_seq_ocorrencia
               AND regra.nr_sequencia = p_nr_seq_regra
               AND filtro.nr_sequencia = p_nr_seq_filtro
               AND filtro.ie_filtro_mat = 'S'
             ORDER BY ie_tipo_item, nr_sequencia;
    END obter_itens_filtro;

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

    PROCEDURE obter_info_protocolo(
        p_nr_seq_ocorrencia IN NUMBER,
        p_cursor            OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT ocorrencia.nr_sequencia,
                   informacao.dt_inicio,
                   NVL(
                       obter_nome_usuario(informacao.nm_usuario_criacao),
                       informacao.nm_usuario_criacao
                   ) nm_usuario_criacao,
                   informacao.dt_revisao,
                   NVL(
                       obter_nome_usuario(informacao.nm_usuario_revisao),
                       informacao.nm_usuario_revisao
                   ) nm_usuario_revisao,
                   informacao.ds_descricao_tecnica,
                   NVL(informacao.ie_vis_desc_tecnica, 'N'),
                   informacao.ds_indicacoes,
                   NVL(informacao.ie_vis_indicacoes, 'N'),
                   informacao.ds_criterios_liberacao,
                   NVL(informacao.ie_vis_criterios_liberacao, 'N'),
                   informacao.ds_criterios_remuneracao,
                   NVL(informacao.ie_vis_criterios_remuneracao, 'N'),
                   informacao.ds_criterios_intercambio,
                   NVL(informacao.ie_vis_criterios_intercambio, 'N'),
                   informacao.ds_referencias,
                   NVL(informacao.ie_vis_referencias, 'N')
              FROM pls_ocorrencia ocorrencia
              LEFT JOIN interface_ocorrencia_info informacao
                ON informacao.nr_seq_ocorrencia = ocorrencia.nr_sequencia
             WHERE ocorrencia.ie_situacao = 'A'
               AND (p_nr_seq_ocorrencia IS NULL
                    OR ocorrencia.nr_sequencia = p_nr_seq_ocorrencia)
             ORDER BY ocorrencia.nr_sequencia;
    END obter_info_protocolo;

    PROCEDURE salvar_info_protocolo(
        p_nr_seq_ocorrencia             IN NUMBER,
        p_ds_descricao_tecnica          IN CLOB,
        p_ie_vis_desc_tecnica            IN VARCHAR2,
        p_ds_indicacoes                 IN CLOB,
        p_ie_vis_indicacoes              IN VARCHAR2,
        p_ds_criterios_liberacao        IN CLOB,
        p_ie_vis_criterios_liberacao     IN VARCHAR2,
        p_ds_criterios_remuneracao      IN CLOB,
        p_ie_vis_criterios_remuneracao   IN VARCHAR2,
        p_ds_criterios_intercambio      IN CLOB,
        p_ie_vis_criterios_intercambio   IN VARCHAR2,
        p_ds_referencias                IN CLOB,
        p_ie_vis_referencias             IN VARCHAR2,
        p_nm_usuario                    IN VARCHAR2
    ) IS
        v_usuario VARCHAR2(100) := TRIM(p_nm_usuario);
        v_vis_desc_tecnica CHAR(1) := UPPER(TRIM(p_ie_vis_desc_tecnica));
        v_vis_indicacoes CHAR(1) := UPPER(TRIM(p_ie_vis_indicacoes));
        v_vis_criterios_liberacao CHAR(1) := UPPER(TRIM(p_ie_vis_criterios_liberacao));
        v_vis_criterios_remuneracao CHAR(1) := UPPER(TRIM(p_ie_vis_criterios_remuneracao));
        v_vis_criterios_intercambio CHAR(1) := UPPER(TRIM(p_ie_vis_criterios_intercambio));
        v_vis_referencias CHAR(1) := UPPER(TRIM(p_ie_vis_referencias));
        v_ocorrencias NUMBER;
    BEGIN
        IF p_nr_seq_ocorrencia IS NULL OR p_nr_seq_ocorrencia <= 0
           OR v_usuario IS NULL OR LENGTHB(v_usuario) > 100
           OR v_vis_desc_tecnica IS NULL OR v_vis_desc_tecnica NOT IN ('S', 'N')
           OR v_vis_indicacoes IS NULL OR v_vis_indicacoes NOT IN ('S', 'N')
           OR v_vis_criterios_liberacao IS NULL
           OR v_vis_criterios_liberacao NOT IN ('S', 'N')
           OR v_vis_criterios_remuneracao IS NULL
           OR v_vis_criterios_remuneracao NOT IN ('S', 'N')
           OR v_vis_criterios_intercambio IS NULL
           OR v_vis_criterios_intercambio NOT IN ('S', 'N')
           OR v_vis_referencias IS NULL OR v_vis_referencias NOT IN ('S', 'N') THEN
            RAISE_APPLICATION_ERROR(-20311, 'Informe dados válidos para as informações do protocolo.');
        END IF;

        SELECT COUNT(1)
          INTO v_ocorrencias
          FROM pls_ocorrencia
         WHERE nr_sequencia = p_nr_seq_ocorrencia
           AND ie_situacao = 'A';

        IF v_ocorrencias <> 1 THEN
            RAISE_APPLICATION_ERROR(-20312, 'Ocorrência ativa não encontrada no Tasy.');
        END IF;

        MERGE INTO interface_ocorrencia_info destino
        USING (
            SELECT p_nr_seq_ocorrencia nr_seq_ocorrencia
              FROM dual
        ) origem
           ON (destino.nr_seq_ocorrencia = origem.nr_seq_ocorrencia)
        WHEN MATCHED THEN
            UPDATE SET destino.ds_descricao_tecnica = p_ds_descricao_tecnica,
                       destino.ie_vis_desc_tecnica = v_vis_desc_tecnica,
                       destino.ds_indicacoes = p_ds_indicacoes,
                       destino.ie_vis_indicacoes = v_vis_indicacoes,
                       destino.ds_criterios_liberacao = p_ds_criterios_liberacao,
                       destino.ie_vis_criterios_liberacao = v_vis_criterios_liberacao,
                       destino.ds_criterios_remuneracao = p_ds_criterios_remuneracao,
                       destino.ie_vis_criterios_remuneracao = v_vis_criterios_remuneracao,
                       destino.ds_criterios_intercambio = p_ds_criterios_intercambio,
                       destino.ie_vis_criterios_intercambio = v_vis_criterios_intercambio,
                       destino.ds_referencias = p_ds_referencias,
                       destino.ie_vis_referencias = v_vis_referencias,
                       destino.nm_usuario_revisao = v_usuario,
                       destino.dt_revisao = SYSDATE
        WHEN NOT MATCHED THEN
            INSERT (
                nr_seq_ocorrencia,
                dt_inicio,
                nm_usuario_criacao,
                dt_revisao,
                nm_usuario_revisao,
                ds_descricao_tecnica,
                ie_vis_desc_tecnica,
                ds_indicacoes,
                ie_vis_indicacoes,
                ds_criterios_liberacao,
                ie_vis_criterios_liberacao,
                ds_criterios_remuneracao,
                ie_vis_criterios_remuneracao,
                ds_criterios_intercambio,
                ie_vis_criterios_intercambio,
                ds_referencias,
                ie_vis_referencias
            )
            VALUES (
                p_nr_seq_ocorrencia,
                SYSDATE,
                v_usuario,
                SYSDATE,
                v_usuario,
                p_ds_descricao_tecnica,
                v_vis_desc_tecnica,
                p_ds_indicacoes,
                v_vis_indicacoes,
                p_ds_criterios_liberacao,
                v_vis_criterios_liberacao,
                p_ds_criterios_remuneracao,
                v_vis_criterios_remuneracao,
                p_ds_criterios_intercambio,
                v_vis_criterios_intercambio,
                p_ds_referencias,
                v_vis_referencias
            );
    END salvar_info_protocolo;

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
