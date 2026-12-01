/* Materializa a análise em W_PLS_ANALISE_ITEM e fornece os dados das abas de faturamento. */
/* Retorna transação, cabeçalho, totais e itens classificados por tipo de despesa e linha. */
CREATE OR REPLACE PACKAGE interface_auditoria_itens_pck AS
    /* Ativa a análise e retorna o identificador da transação materializada. */
    PROCEDURE ativar(nr_seq_analise_p IN NUMBER, nm_usuario_p IN VARCHAR2, nr_id_transacao_p OUT NUMBER);
    /* Retorna cabeçalho, lote, guia, datas, totais e legenda da transação. */
    PROCEDURE obter_cabecalho(nr_seq_analise_p IN NUMBER, nr_id_transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    /* Retorna os itens IC classificados para as abas de faturamento. */
    PROCEDURE obter_itens(nr_seq_analise_p IN NUMBER, nr_id_transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    /* Retorna as linhas agrupadas da conta geral da análise. */
    PROCEDURE obter_conta_geral(nr_seq_analise_p IN NUMBER, nr_id_transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    /* Complementa os itens da conta geral com dados de materiais da origem Tasy. */
    PROCEDURE obter_detalhes_materiais(nr_seq_analise_p IN NUMBER, nr_id_transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    /* Complementa os itens da conta geral com horários de execução dos procedimentos. */
    PROCEDURE obter_detalhes_procedimentos(nr_seq_analise_p IN NUMBER, nr_id_transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    /* Informa se existem itens de uma origem na análise. */
    PROCEDURE possui_origem(nr_seq_analise_p IN NUMBER, existe_p OUT VARCHAR2);
END interface_auditoria_itens_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_itens_pck AS
    PROCEDURE ativar(nr_seq_analise_p IN NUMBER, nm_usuario_p IN VARCHAR2, nr_id_transacao_p OUT NUMBER) IS
    BEGIN
        nr_id_transacao_p := 0;
        pls_atualiza_tela_analise_cta(nr_seq_analise_p, 4, NULL, 'N', 'N', 'S', nm_usuario_p, 'N', 'N', nr_id_transacao_p, 'S', NULL);
    END ativar;

    PROCEDURE obter_cabecalho(nr_seq_analise_p IN NUMBER, nr_id_transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            SELECT ds_tipo_internacao, ds_tipo_faturamento
              FROM w_pls_analise_cabecalho
             WHERE nr_seq_analise = nr_seq_analise_p AND nr_id_transacao = nr_id_transacao_p;
    END obter_cabecalho;

    PROCEDURE obter_itens(nr_seq_analise_p IN NUMBER, nr_id_transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            SELECT a.*, protocolo.nr_seq_lote_conta nr_lote_analise,
                   protocolo.nr_protocolo_prestador nr_protocolo_prestador,
                   TO_CHAR(lote.dt_lote, 'DD/MM/YYYY') dt_criacao_lote,
                   TO_CHAR(conta.dt_inicio_faturamento, 'DD/MM/YYYY') dt_inicio_faturamento,
                   TO_CHAR(conta.dt_fim_faturamento, 'DD/MM/YYYY') dt_fim_faturamento,
                   TO_CHAR(conta.dt_entrada, 'DD/MM/YYYY') dt_entrada,
                   TO_CHAR(conta.dt_alta, 'DD/MM/YYYY') dt_alta,
                   TO_CHAR(conta.dt_emissao, 'DD/MM/YYYY') dt_emissao_guia,
                   guia.cd_guia_prestador,
                   CASE WHEN a.ie_tipo_linha <> 'T' AND a.ie_status_analise IN ('V','E','A','C','I') THEN a.ie_status_analise END ie_status_legenda,
                   CASE WHEN guia.ie_consulta_urgencia = 'S' THEN 'Sim' ELSE 'Não' END ie_consulta_urgencia,
                   SUBSTR(obter_valor_dominio(30, a.ie_origem_proced), 1, 255) ds_origem_proced,
                   pls_obter_totais_analise(a.nr_seq_analise,a.nr_id_transacao,a.nr_seq_conta,'VL_AP') vl_apresentado_f,
                   pls_obter_totais_analise(a.nr_seq_analise,a.nr_id_transacao,a.nr_seq_conta,'VL_GL') vl_glosa_f,
                   pls_obter_totais_analise(a.nr_seq_analise,a.nr_id_transacao,a.nr_seq_conta,'VL_LB') vl_liberado_f,
                   pls_obter_totais_analise(a.nr_seq_analise,a.nr_id_transacao,a.nr_seq_conta,'VL_CL') vl_calculado_f,
                   pls_obter_totais_analise(a.nr_seq_analise,a.nr_id_transacao,a.nr_seq_conta,'QT_AP') qt_item_apresentado_f,
                   pls_obter_totais_analise(a.nr_seq_analise,a.nr_id_transacao,a.nr_seq_conta,'QT_LB') qt_item_liberado_f,
                   pls_obter_totais_analise(a.nr_seq_analise,a.nr_id_transacao,a.nr_seq_conta,'VL_PD') vl_pendente_f,
                   (SELECT COUNT(1)
                      FROM pls_ocorrencia_benef o
                     WHERE o.nr_seq_conta = a.nr_seq_conta
                       AND o.nr_seq_conta_proc IS NULL
                       AND o.nr_seq_conta_mat IS NULL
                       AND o.nr_seq_proc_partic IS NULL
                       AND o.nr_seq_conta_pos_estab IS NULL
                       AND (o.nr_seq_ocorrencia IS NULL OR EXISTS (
                           SELECT 1
                             FROM interface_ocorrencia_config configuracao
                            WHERE configuracao.nr_seq_ocorrencia = o.nr_seq_ocorrencia
                              AND configuracao.ie_tipo_ocorrencia = 'A'
                              AND configuracao.ie_habilitado = 'S'
                       )))
                   + (SELECT COUNT(1)
                        FROM pls_conta_glosa g
                       WHERE g.nr_seq_conta = a.nr_seq_conta
                         AND g.nr_seq_conta_proc IS NULL
                         AND g.nr_seq_conta_mat IS NULL
                         AND g.nr_seq_proc_partic IS NULL
                         AND g.nr_seq_ocorrencia_benef IS NULL
                         AND (g.nr_seq_ocorrencia IS NULL OR EXISTS (
                             SELECT 1
                               FROM interface_ocorrencia_config configuracao
                              WHERE configuracao.nr_seq_ocorrencia = g.nr_seq_ocorrencia
                                AND configuracao.ie_tipo_ocorrencia = 'A'
                                AND configuracao.ie_habilitado = 'S'
                         ))
                         AND g.nr_seq_conta_pos_estab IS NULL
                         AND NOT EXISTS (
                             SELECT 1
                               FROM pls_ocorrencia_benef o
                              WHERE o.nr_seq_glosa = g.nr_sequencia)) qt_ocorrencias
              FROM w_pls_analise_item a
              INNER JOIN pls_conta conta ON conta.nr_sequencia = a.nr_seq_conta
              LEFT JOIN pls_protocolo_conta protocolo ON protocolo.nr_sequencia = a.nr_seq_protocolo
              LEFT JOIN pls_lote_protocolo_conta lote ON lote.nr_sequencia = protocolo.nr_seq_lote_conta
              LEFT JOIN pls_guia_plano guia ON guia.nr_sequencia = a.nr_seq_guia
             WHERE a.nr_seq_analise = nr_seq_analise_p AND a.nr_id_transacao = nr_id_transacao_p
               AND a.ie_tipo_linha = 'C' AND a.nr_seq_conta IS NOT NULL
             ORDER BY a.nr_ordem_1, a.nr_ordem_2;
    END obter_itens;

    PROCEDURE obter_conta_geral(nr_seq_analise_p IN NUMBER, nr_id_transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            -- Consolida os totais por conta para evitar chamadas escalares por item.
            WITH contas AS (
                SELECT nr_seq_conta
                  FROM w_pls_analise_item
                 WHERE nr_seq_analise = nr_seq_analise_p
                   AND nr_id_transacao = nr_id_transacao_p
                   AND ie_tipo_linha = 'C'
                   AND nr_seq_conta IS NOT NULL
                 GROUP BY nr_seq_conta
            ),
            codigos_procedimentos AS (
                SELECT /*+ MATERIALIZE */ DISTINCT cd_procedimento
                  FROM w_pls_analise_item
                 WHERE nr_seq_analise = nr_seq_analise_p
                   AND nr_id_transacao = nr_id_transacao_p
                   AND ie_tipo_linha = 'IC'
                   AND nr_seq_conta IS NOT NULL
            ),
            procedimentos_hemo AS (
                SELECT DISTINCT codigo.cd_procedimento
                  FROM codigos_procedimentos codigo
                  JOIN prescr_procedimento p ON p.cd_procedimento = codigo.cd_procedimento
                  JOIN san_derivado d ON d.nr_sequencia = p.nr_seq_derivado
                 WHERE p.nr_seq_solic_sangue IS NOT NULL
                   AND (
                       d.cd_procedimento = codigo.cd_procedimento
                       OR EXISTS (
                           SELECT 1
                             FROM proc_interno pi
                            WHERE pi.nr_sequencia = d.nr_seq_proc_interno
                              AND pi.cd_procedimento = codigo.cd_procedimento
                       )
                   )
            ),
            totais_procedimentos AS (
                SELECT p.nr_seq_conta,
                       SUM(p.vl_procedimento_imp) vl_apresentado,
                       SUM(p.vl_glosa) vl_glosa,
                       SUM(p.vl_liberado) vl_liberado,
                       SUM(p.vl_procedimento) vl_calculado
                  FROM pls_conta_proc_v p
                  JOIN contas c ON c.nr_seq_conta = p.nr_seq_conta
                 WHERE p.nr_seq_analise = nr_seq_analise_p
                   AND p.ie_status NOT IN ('D', 'M')
                 GROUP BY p.nr_seq_conta
            ),
            totais_materiais AS (
                SELECT m.nr_seq_conta,
                       SUM(m.vl_material_imp) vl_apresentado,
                       SUM(m.vl_glosa) vl_glosa,
                       SUM(m.vl_liberado) vl_liberado,
                       SUM(m.vl_material) vl_calculado
                  FROM pls_conta_mat_v m
                  JOIN contas c ON c.nr_seq_conta = m.nr_seq_conta
                 WHERE m.nr_seq_analise = nr_seq_analise_p
                   AND m.ie_status NOT IN ('D', 'M')
                 GROUP BY m.nr_seq_conta
            ),
            totais_itens AS (
                SELECT i.nr_seq_conta,
                       SUM(CASE WHEN i.ie_tipo_item IN ('M', 'P') THEN i.qt_apresentada END) qt_apresentada,
                       SUM(CASE WHEN i.ie_tipo_item IN ('M', 'P') THEN i.qt_liberado END) qt_liberado,
                       SUM(CASE WHEN i.ie_tipo_item IN ('M', 'P') AND i.ie_status_item = 'P'
                                THEN i.vl_apresentado END) vl_pendente
                  FROM w_pls_analise_item i
                  JOIN contas c ON c.nr_seq_conta = i.nr_seq_conta
                 WHERE i.nr_seq_analise = nr_seq_analise_p
                   AND i.nr_id_transacao = nr_id_transacao_p
                   AND i.ie_tipo_linha = 'IC'
                 GROUP BY i.nr_seq_conta
            ),
            totais AS (
                SELECT c.nr_seq_conta,
                       NVL(p.vl_apresentado, 0) + NVL(m.vl_apresentado, 0) vl_apresentado_f,
                       NVL(p.vl_glosa, 0) + NVL(m.vl_glosa, 0) vl_glosa_f,
                       NVL(p.vl_liberado, 0) + NVL(m.vl_liberado, 0) vl_liberado_f,
                       NVL(p.vl_calculado, 0) + NVL(m.vl_calculado, 0) vl_calculado_f,
                       NVL(i.qt_apresentada, 0) qt_item_apresentado_f,
                       NVL(i.qt_liberado, 0) qt_item_liberado_f,
                       NVL(i.vl_pendente, 0) vl_pendente_f
                  FROM contas c
                  LEFT JOIN totais_procedimentos p ON p.nr_seq_conta = c.nr_seq_conta
                  LEFT JOIN totais_materiais m ON m.nr_seq_conta = c.nr_seq_conta
                  LEFT JOIN totais_itens i ON i.nr_seq_conta = c.nr_seq_conta
            )
            SELECT a.*, SUBSTR(obter_valor_dominio(30, a.ie_origem_proced), 1, 255) ds_origem_proced,
                   SUBSTR(obter_valor_dominio(3259, TO_CHAR(a.tp_rede_min)), 1, 255) ds_rede,
                   CASE WHEN procedimentos_hemo.cd_procedimento IS NOT NULL THEN 'HM' ELSE 'P' END ie_tipo_procedimento,
                   CASE
                     WHEN a.ie_tipo_despesa = '1'
                      AND a.nr_seq_conta_proc IS NOT NULL
                      AND EXISTS (
                          SELECT 1
                            FROM pls_conta_proc procedimento_conta
                            JOIN procedimento proc
                              ON proc.cd_procedimento = procedimento_conta.cd_procedimento
                           WHERE procedimento_conta.nr_sequencia = a.nr_seq_conta_proc
                             AND proc.nr_seq_grupo_rec = (
                                 SELECT TO_NUMBER(configuracao.vl_configuracao)
                                   FROM interface_configuracao configuracao
                                  WHERE configuracao.cd_configuracao = 'GRUPO_RECEITA_HONORARIOS'
                             )
                      ) THEN 'S'
                     ELSE 'N'
                   END ie_honorario,
                   CASE WHEN a.ie_tipo_linha <> 'T' AND a.ie_status_analise IN ('V','E','A','C','I') THEN a.ie_status_analise END ie_status_legenda,
                   NVL(totais.vl_apresentado_f, 0) vl_apresentado_f,
                   NVL(totais.vl_glosa_f, 0) vl_glosa_f,
                   NVL(totais.vl_liberado_f, 0) vl_liberado_f,
                   NVL(totais.vl_calculado_f, 0) vl_calculado_f,
                   NVL(totais.qt_item_apresentado_f, 0) qt_item_apresentado_f,
                   NVL(totais.qt_item_liberado_f, 0) qt_item_liberado_f,
                   NVL(totais.vl_pendente_f, 0) vl_pendente_f,
                   TO_NUMBER(DECODE(a.ie_tipo_linha,'T',NULL,a.vl_apresentado-a.vl_calculado)) vl_diferenca,
                   a.qt_apresentada qt_item_apresentado, a.qt_liberado qt_item_liberado,
                   CASE WHEN NVL(a.ie_status_item,'X') IN ('S','L') THEN NVL(a.qt_apresentada,0) ELSE 0 END qt_resumo_item_cobrado,
                   CASE WHEN NVL(a.ie_status_item,'X') IN ('S','L') THEN NVL(a.qt_apresentada,0)-NVL(a.qt_liberado,0) ELSE 0 END qt_resumo_item_glosado,
                   CASE WHEN NVL(a.ie_status_item,'X') IN ('S','L') THEN NVL(a.qt_liberado,0) ELSE 0 END qt_resumo_item_autorizado,
                   GREATEST(
                       0,
                       NVL(a.qt_apresentada, 0)
                       - CASE WHEN NVL(a.ie_status_item, 'X') IN ('S', 'L')
                              THEN NVL(a.qt_apresentada, 0) - NVL(a.qt_liberado, 0)
                              ELSE 0 END
                       - CASE WHEN NVL(a.ie_status_item, 'X') IN ('S', 'L')
                              THEN NVL(a.qt_liberado, 0)
                              ELSE 0 END
                   ) qt_item_pendente,
                   CASE
                     WHEN NVL(a.qt_apresentada, 0)
                       - CASE WHEN NVL(a.ie_status_item, 'X') IN ('S', 'L')
                              THEN NVL(a.qt_apresentada, 0) - NVL(a.qt_liberado, 0)
                              ELSE 0 END
                       - CASE WHEN NVL(a.ie_status_item, 'X') IN ('S', 'L')
                              THEN NVL(a.qt_liberado, 0)
                              ELSE 0 END <= 0 THEN 'S'
                     ELSE 'N'
                   END ie_item_analisado,
                   CASE
                     WHEN a.nr_seq_conta_mat IS NOT NULL THEN
                       (SELECT COUNT(1) FROM pls_ocorrencia_benef o
                         WHERE o.nr_seq_conta_mat = a.nr_seq_conta_mat
                           AND (o.nr_seq_ocorrencia IS NULL OR EXISTS (
                               SELECT 1
                                 FROM interface_ocorrencia_config configuracao
                                WHERE configuracao.nr_seq_ocorrencia = o.nr_seq_ocorrencia
                                  AND configuracao.ie_tipo_ocorrencia = 'A'
                                  AND configuracao.ie_habilitado = 'S'
                           )))
                       + (SELECT COUNT(1) FROM pls_conta_glosa g
                           WHERE g.nr_seq_conta_mat = a.nr_seq_conta_mat
                             AND g.nr_seq_ocorrencia_benef IS NULL
                             AND (g.nr_seq_ocorrencia IS NULL OR EXISTS (
                                 SELECT 1
                                   FROM interface_ocorrencia_config configuracao
                                  WHERE configuracao.nr_seq_ocorrencia = g.nr_seq_ocorrencia
                                    AND configuracao.ie_tipo_ocorrencia = 'A'
                                    AND configuracao.ie_habilitado = 'S'
                             ))
                             AND g.nr_seq_conta_pos_estab IS NULL
                             AND NOT EXISTS (
                                 SELECT 1 FROM pls_ocorrencia_benef o
                                  WHERE o.nr_seq_glosa = g.nr_sequencia))
                     WHEN a.nr_seq_proc_partic IS NOT NULL THEN
                       (SELECT COUNT(1) FROM pls_ocorrencia_benef o
                         WHERE o.nr_seq_proc_partic = a.nr_seq_proc_partic
                           AND (o.nr_seq_ocorrencia IS NULL OR EXISTS (
                               SELECT 1
                                 FROM interface_ocorrencia_config configuracao
                                WHERE configuracao.nr_seq_ocorrencia = o.nr_seq_ocorrencia
                                  AND configuracao.ie_tipo_ocorrencia = 'A'
                                  AND configuracao.ie_habilitado = 'S'
                           )))
                       + (SELECT COUNT(1) FROM pls_conta_glosa g
                           WHERE g.nr_seq_proc_partic = a.nr_seq_proc_partic
                             AND g.nr_seq_ocorrencia_benef IS NULL
                             AND (g.nr_seq_ocorrencia IS NULL OR EXISTS (
                                 SELECT 1
                                   FROM interface_ocorrencia_config configuracao
                                  WHERE configuracao.nr_seq_ocorrencia = g.nr_seq_ocorrencia
                                    AND configuracao.ie_tipo_ocorrencia = 'A'
                                    AND configuracao.ie_habilitado = 'S'
                             ))
                             AND g.nr_seq_conta_pos_estab IS NULL
                             AND NOT EXISTS (
                                 SELECT 1 FROM pls_ocorrencia_benef o
                                  WHERE o.nr_seq_glosa = g.nr_sequencia))
                     ELSE
                       (SELECT COUNT(1) FROM pls_ocorrencia_benef o
                         WHERE o.nr_seq_conta_proc = a.nr_seq_conta_proc
                           AND o.nr_seq_proc_partic IS NULL
                           AND (o.nr_seq_ocorrencia IS NULL OR EXISTS (
                               SELECT 1
                                 FROM interface_ocorrencia_config configuracao
                                WHERE configuracao.nr_seq_ocorrencia = o.nr_seq_ocorrencia
                                  AND configuracao.ie_tipo_ocorrencia = 'A'
                                  AND configuracao.ie_habilitado = 'S'
                           )))
                       + (SELECT COUNT(1) FROM pls_conta_glosa g
                           WHERE g.nr_seq_conta_proc = a.nr_seq_conta_proc
                             AND g.nr_seq_proc_partic IS NULL
                             AND g.nr_seq_ocorrencia_benef IS NULL
                             AND (g.nr_seq_ocorrencia IS NULL OR EXISTS (
                                 SELECT 1
                                   FROM interface_ocorrencia_config configuracao
                                  WHERE configuracao.nr_seq_ocorrencia = g.nr_seq_ocorrencia
                                    AND configuracao.ie_tipo_ocorrencia = 'A'
                                    AND configuracao.ie_habilitado = 'S'
                             ))
                             AND g.nr_seq_conta_pos_estab IS NULL
                             AND NOT EXISTS (
                                 SELECT 1 FROM pls_ocorrencia_benef o
                                  WHERE o.nr_seq_glosa = g.nr_sequencia))
                   END qt_ocorrencias,
                   guia.cd_guia_prestador, CASE WHEN guia.ie_consulta_urgencia='S' THEN 'Sim' ELSE 'Não' END ie_consulta_urgencia
              FROM w_pls_analise_item a
              LEFT JOIN pls_guia_plano guia ON guia.nr_sequencia=a.nr_seq_guia
              LEFT JOIN totais ON totais.nr_seq_conta = a.nr_seq_conta
              LEFT JOIN procedimentos_hemo ON procedimentos_hemo.cd_procedimento = a.cd_procedimento
             WHERE a.nr_seq_analise = nr_seq_analise_p AND a.nr_id_transacao = nr_id_transacao_p
               AND a.ie_tipo_linha = 'IC' AND a.nr_seq_conta IS NOT NULL
             ORDER BY a.nr_ordem_1, a.nr_ordem_2;
    END obter_conta_geral;

    PROCEDURE obter_detalhes_materiais(nr_seq_analise_p IN NUMBER, nr_id_transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            SELECT DISTINCT material.nr_sequencia,
                   material.cd_material_imp,
                   material.ds_material_imp,
                   tabela.ds_tabela,
                   tabela.cd_tabela_xml,
                   material.dt_inicio_atend,
                   material.dt_fim_atend
              FROM w_pls_analise_item item
              JOIN pls_conta_mat material
                ON material.nr_sequencia = item.nr_seq_conta_mat
              LEFT JOIN tiss_tipo_tabela tabela
                ON tabela.nr_sequencia = material.nr_seq_tiss_tabela
             WHERE item.nr_seq_analise = nr_seq_analise_p
               AND item.nr_id_transacao = nr_id_transacao_p
               AND item.nr_seq_conta_mat IS NOT NULL;
    END obter_detalhes_materiais;

    PROCEDURE obter_detalhes_procedimentos(nr_seq_analise_p IN NUMBER, nr_id_transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            SELECT DISTINCT procedimento.nr_sequencia,
                   procedimento.dt_inicio_proc,
                   procedimento.dt_fim_proc
              FROM w_pls_analise_item item
              JOIN pls_conta_proc procedimento
                ON procedimento.nr_sequencia = item.nr_seq_conta_proc
             WHERE item.nr_seq_analise = nr_seq_analise_p
               AND item.nr_id_transacao = nr_id_transacao_p
               AND item.nr_seq_conta_proc IS NOT NULL;
    END obter_detalhes_procedimentos;

    PROCEDURE possui_origem(nr_seq_analise_p IN NUMBER, existe_p OUT VARCHAR2) IS
    BEGIN
        SELECT CASE WHEN EXISTS (SELECT 1 FROM pls_analise_conta WHERE nr_sequencia=nr_seq_analise_p) THEN 'S' ELSE 'N' END INTO existe_p FROM dual;
    END possui_origem;
END interface_auditoria_itens_pck;
/
