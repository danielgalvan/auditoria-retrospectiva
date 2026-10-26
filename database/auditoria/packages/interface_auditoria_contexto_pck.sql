/* Consultas de contexto, informações da conta e acesso. */
CREATE OR REPLACE PACKAGE interface_auditoria_contexto_pck AS
    PROCEDURE obter_beneficiario (
        nr_seq_analise_p    IN NUMBER,
        nr_id_transacao_p   IN NUMBER,
        c1                  OUT SYS_REFCURSOR
    );

    PROCEDURE obter_lote_faturamento (
        nr_seq_analise_p    IN NUMBER,
        nr_id_transacao_p   IN NUMBER,
        c1                  OUT SYS_REFCURSOR
    );

    PROCEDURE obter_contexto_tecnico (nr_seq_analise_p IN NUMBER, nr_id_transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR);

    PROCEDURE obter_tempos_analise (nr_seq_analise_p IN NUMBER, c1 OUT SYS_REFCURSOR);

    PROCEDURE obter_detalhes_grupos_analise (analise_p IN NUMBER, c1 OUT SYS_REFCURSOR);

    PROCEDURE obter_dados_acesso_analise (
        analise_p IN NUMBER,
        log_acesso_p OUT SYS_REFCURSOR,
        resumo_grupos_p OUT SYS_REFCURSOR,
        tempo_total_analise_p OUT NUMBER,
        tempo_total_visualizacao_p OUT NUMBER
    );
END interface_auditoria_contexto_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_contexto_pck AS

    PROCEDURE obter_beneficiario (nr_seq_analise_p IN NUMBER, nr_id_transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            SELECT temp.nr_sequencia, temp.nr_seq_segurado,
                   SUBSTR(pls_obter_dados_segurado(temp.nr_seq_segurado, 'N'), 1, 255),
                   SUBSTR(pls_obter_idade_segurado(temp.nr_seq_segurado, SYSDATE, 'D'), 1, 30),
                   SUBSTR(pls_obter_acomodacoes_plano(seg.nr_seq_plano), 1, 255),
                   CASE pf.ie_sexo WHEN 'F' THEN 'Feminino' WHEN 'M' THEN 'Masculino' ELSE pf.ie_sexo END,
                   (SELECT MAX(carteira.cd_usuario_plano) KEEP (DENSE_RANK FIRST ORDER BY carteira.ie_situacao, carteira.dt_inicio_vigencia DESC, carteira.nr_sequencia DESC)
                      FROM pls_segurado_carteira carteira
                     WHERE carteira.nr_seq_segurado = seg.nr_sequencia)
              FROM pls_analise_conta_temp temp
              LEFT JOIN pls_segurado seg ON seg.nr_sequencia = temp.nr_seq_segurado
              LEFT JOIN pessoa_fisica pf ON pf.cd_pessoa_fisica = seg.cd_pessoa_fisica
             WHERE temp.nr_sequencia = nr_seq_analise_p
               AND temp.nr_id_transacao = COALESCE(
                   (SELECT MAX(t.nr_id_transacao) FROM pls_analise_conta_temp t WHERE t.nr_sequencia = nr_seq_analise_p AND t.nr_id_transacao = nr_id_transacao_p),
                   (SELECT MAX(t.nr_id_transacao) FROM pls_analise_conta_temp t WHERE t.nr_sequencia = nr_seq_analise_p)
               );
    END obter_beneficiario;

    PROCEDURE obter_lote_faturamento (nr_seq_analise_p IN NUMBER, nr_id_transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            SELECT temp.nr_seq_lote_protocolo, temp.nr_seq_protocolo,
                   (SELECT MAX(guia.cd_guia_prestador)
                      FROM w_pls_analise_item item
                      JOIN pls_guia_plano guia ON guia.nr_sequencia = item.nr_seq_guia
                     WHERE item.nr_seq_analise = temp.nr_sequencia
                       AND item.nr_id_transacao = temp.nr_id_transacao
                       AND item.nr_seq_protocolo = temp.nr_seq_protocolo
                       AND item.ie_tipo_linha = 'C'
                       AND item.nr_seq_conta IS NOT NULL),
                   (SELECT MAX(protocolo.nr_seq_lote_conta)
                      FROM pls_protocolo_conta protocolo
                     WHERE protocolo.nr_sequencia = temp.nr_seq_protocolo),
                   temp.cd_guia,
                   temp.nm_prestador_f, temp.nr_fatura_f,
                   fatura.dt_emissao_fatura, fatura.dt_recebimento_fatura, fatura.dt_vencimento_fatura,
                   fatura.nm_usuario, obter_desc_usuario(fatura.nm_usuario),
                   (SELECT MAX(item.nr_seq_requisicao) KEEP (DENSE_RANK LAST ORDER BY item.nr_id_transacao) FROM w_pls_analise_item item WHERE item.nr_seq_analise = nr_seq_analise_p),
                   pessoa_juridica.nr_ddi_telefone, pessoa_juridica.nr_ddd_telefone,
                   pessoa_juridica.nr_telefone, pessoa_juridica.ds_email
              FROM pls_analise_conta_temp temp
              LEFT JOIN ptu_fatura fatura ON fatura.nr_fatura = TO_CHAR(temp.nr_fatura_f)
              LEFT JOIN pls_prestador prestador ON prestador.nr_sequencia = temp.nr_seq_prestador
              LEFT JOIN pessoa_juridica ON pessoa_juridica.cd_cgc = prestador.cd_cgc
             WHERE temp.nr_sequencia = nr_seq_analise_p
               AND temp.nr_id_transacao = COALESCE(
                   (SELECT MAX(t.nr_id_transacao) FROM pls_analise_conta_temp t WHERE t.nr_sequencia = nr_seq_analise_p AND t.nr_id_transacao = nr_id_transacao_p),
                   (SELECT MAX(t.nr_id_transacao) FROM pls_analise_conta_temp t WHERE t.nr_sequencia = nr_seq_analise_p)
               );
    END obter_lote_faturamento;

    PROCEDURE obter_contexto_tecnico (nr_seq_analise_p IN NUMBER, nr_id_transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            SELECT temp.nr_sequencia, temp.ds_status, temp.dt_analise, temp.dt_prazo_analise,
                   (SELECT SUM(item.vl_apresentado) FROM w_pls_analise_item item WHERE item.nr_seq_analise = temp.nr_sequencia AND item.nr_id_transacao = nr_id_transacao_p),
                   (SELECT SUM(item.vl_calculado) FROM w_pls_analise_item item WHERE item.nr_seq_analise = temp.nr_sequencia AND item.nr_id_transacao = nr_id_transacao_p),
                   (SELECT SUM(item.vl_glosa) FROM w_pls_analise_item item WHERE item.nr_seq_analise = temp.nr_sequencia AND item.nr_id_transacao = nr_id_transacao_p),
                   temp.vl_liberado, conta.nm_usuario, obter_desc_usuario(conta.nm_usuario)
              FROM pls_analise_conta_temp temp
              LEFT JOIN pls_analise_conta conta ON conta.nr_sequencia = temp.nr_sequencia
             WHERE temp.nr_sequencia = nr_seq_analise_p AND temp.nr_id_transacao = nr_id_transacao_p;
    END obter_contexto_tecnico;

    /* Calcula os tempos do grupo atual, do auditor e o tempo acumulado da análise. */
    PROCEDURE obter_tempos_analise (nr_seq_analise_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            WITH transacao_atual AS (
                SELECT temp.nr_seq_grupo_auditor,
                       ROW_NUMBER() OVER (ORDER BY temp.nr_id_transacao DESC) rn
                  FROM pls_analise_conta_temp temp
                 WHERE temp.nr_sequencia = nr_seq_analise_p
            ), grupo_atual AS (
                SELECT grupo.nr_sequencia,
                       grupo.nr_seq_grupo,
                       grupo.dt_inicio_auditor,
                       grupo.dt_liberacao,
                       ROW_NUMBER() OVER (ORDER BY grupo.nr_sequencia DESC) rn
                  FROM pls_auditoria_conta_grupo grupo
                 WHERE grupo.nr_seq_analise = nr_seq_analise_p
                   AND grupo.nr_seq_grupo = COALESCE(
                       (SELECT nr_seq_grupo_auditor FROM transacao_atual WHERE rn = 1),
                       (SELECT analise.nr_seq_grupo_auditor
                          FROM pls_analise_conta analise
                         WHERE analise.nr_sequencia = nr_seq_analise_p)
                   )
            )
            SELECT SUBSTR(grupo_auditor.nm_grupo_auditor, 1, 255) nm_grupo_atual,
                   SUBSTR(pls_obter_tempo_analise(grupo_atual.nr_sequencia), 1, 255) qt_horas_analise,
                   SUBSTR(
                       CASE
                           WHEN grupo_atual.dt_inicio_auditor IS NULL THEN ''
                           ELSE formatar_hora(NULL, NVL(grupo_atual.dt_liberacao, SYSDATE) - grupo_atual.dt_inicio_auditor)
                       END,
                       1,
                       255
                   ) qt_horas_auditor,
                   SUBSTR(pls_obter_tempo_analise_total(nr_seq_analise_p), 1, 255) qt_tempo
              FROM pls_analise_conta analise
              LEFT JOIN grupo_atual ON grupo_atual.rn = 1
              LEFT JOIN pls_grupo_auditor grupo_auditor
                ON grupo_auditor.nr_sequencia = grupo_atual.nr_seq_grupo
             WHERE analise.nr_sequencia = nr_seq_analise_p;
    END obter_tempos_analise;

    PROCEDURE obter_detalhes_grupos_analise (analise_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            SELECT a.nr_sequencia AS nr_sequencia,
                   a.nr_seq_ordem AS nr_seq_ordem,
                   a.dt_liberacao AS dt_liberacao,
                   a.nr_seq_grupo AS nr_seq_grupo,
                   SUBSTR(pls_obter_nome_grupo_auditor(a.nr_seq_grupo), 1, 255) AS nm_grupo,
                   SUBSTR(obter_nome_usuario(a.nm_auditor_atual), 1, 255) AS ds_auditor_atual,
                   a.ds_observacao AS ds_observacao,
                   SUBSTR(pls_obter_tempo_analise(a.nr_sequencia), 1, 255) AS qt_horas_analise,
                   SUBSTR(
                       CASE
                           WHEN a.dt_inicio_auditor IS NULL THEN ''
                           ELSE formatar_hora(
                               NULL,
                               NVL(a.dt_liberacao, SYSDATE) - a.dt_inicio_auditor
                           )
                       END,
                       1,
                       255
                   ) AS qt_horas_auditor,
                   SUBSTR(
                       obter_nome_usuario(
                           pls_obter_auditor_grupo(a.nr_seq_grupo_membro, 'A')
                       ),
                       1,
                       80
                   ) AS nm_usuario_enc,
                   SUBSTR(
                       pls_obter_auditor_grupo(a.nr_seq_grupo_membro, 'G'),
                       1,
                       255
                   ) AS nm_grupo_enc,
                   a.dt_encaminhamento AS dt_encaminhamento,
                   SUBSTR(a.ds_obs_encaminhamento, 1, 255) AS ds_obs_encaminhamento_grid,
                   SUBSTR(
                       obter_valor_dominio(6056, a.ie_origem_finalizacao),
                       1,
                       255
                   ) AS ds_origem_finalizacao
              FROM pls_auditoria_conta_grupo a
             WHERE a.nr_seq_analise = analise_p
             ORDER BY a.nr_sequencia;
    END obter_detalhes_grupos_analise;

    /* Retorna o log individual, os tempos por grupo e os totais da análise. */
    PROCEDURE obter_dados_acesso_analise (
        analise_p IN NUMBER,
        log_acesso_p OUT SYS_REFCURSOR,
        resumo_grupos_p OUT SYS_REFCURSOR,
        tempo_total_analise_p OUT NUMBER,
        tempo_total_visualizacao_p OUT NUMBER
    ) IS
    BEGIN
        OPEN log_acesso_p FOR
            SELECT TRUNC((NVL(b.dt_fim_acesso, SYSDATE) - b.dt_inicio_acesso) * 1440, 2) qt_tempo,
                   DECODE(b.ie_tipo_acesso, 'A', 'Análise', 'Visualização') ds_acesso,
                   SUBSTR(obter_nome_usuario(b.nm_usuario_auditor), 1, 255) ds_pessoa,
                   b.dt_inicio_acesso,
                   b.dt_fim_acesso,
                   b.nr_seq_grupo_auditor
              FROM pls_analise_log_acesso b
             WHERE b.nr_seq_analise = analise_p
             ORDER BY b.dt_inicio_acesso DESC, b.dt_fim_acesso;

        OPEN resumo_grupos_p FOR
            SELECT nr_seq_ordem,
                   ds_grupo,
                   qt_tempo_visualizacao,
                   qt_tempo_analise,
                   nr_seq_grupo_auditor
              FROM (
                    SELECT c.nr_seq_ordem,
                           SUBSTR(a.nm_grupo_auditor, 1, 255) ds_grupo,
                           pls_obter_tempo_acesso_analise(
                               b.nr_seq_analise, b.nr_seq_grupo_auditor, 'V'
                           ) qt_tempo_visualizacao,
                           pls_obter_tempo_acesso_analise(
                               b.nr_seq_analise, b.nr_seq_grupo_auditor, 'A'
                           ) qt_tempo_analise,
                           b.nr_seq_grupo_auditor
                      FROM pls_auditoria_conta_grupo c,
                           pls_analise_log_acesso b,
                           pls_grupo_auditor a
                     WHERE a.nr_sequencia = b.nr_seq_grupo_auditor
                       AND b.nr_seq_analise = c.nr_seq_analise
                       AND c.nr_seq_grupo = a.nr_sequencia
                       AND b.nr_seq_analise = analise_p
                     GROUP BY a.nm_grupo_auditor,
                              b.nr_seq_analise,
                              b.nr_seq_grupo_auditor,
                              c.nr_seq_ordem
                    UNION ALL
                    SELECT NULL nr_seq_ordem,
                           SUBSTR(a.nm_grupo_auditor, 1, 255) ds_grupo,
                           pls_obter_tempo_acesso_analise(
                               b.nr_seq_analise, b.nr_seq_grupo_auditor, 'V'
                           ) qt_tempo_visualizacao,
                           pls_obter_tempo_acesso_analise(
                               b.nr_seq_analise, b.nr_seq_grupo_auditor, 'A'
                           ) qt_tempo_analise,
                           b.nr_seq_grupo_auditor
                      FROM pls_analise_log_acesso b,
                           pls_grupo_auditor a
                     WHERE a.nr_sequencia = b.nr_seq_grupo_auditor
                       AND b.nr_seq_analise = analise_p
                       AND NOT EXISTS (
                           SELECT 1
                             FROM pls_auditoria_conta_grupo c
                            WHERE b.nr_seq_analise = c.nr_seq_analise
                              AND c.nr_seq_grupo = a.nr_sequencia
                       )
                     GROUP BY a.nm_grupo_auditor,
                              b.nr_seq_analise,
                              b.nr_seq_grupo_auditor
                    UNION ALL
                    SELECT NULL nr_seq_ordem,
                           'Sem grupo' ds_grupo,
                           pls_obter_tempo_acesso_analise(
                               b.nr_seq_analise, NULL, 'V'
                           ) qt_tempo_visualizacao,
                           pls_obter_tempo_acesso_analise(
                               b.nr_seq_analise, NULL, 'A'
                           ) qt_tempo_analise,
                           b.nr_seq_grupo_auditor
                      FROM pls_analise_log_acesso b
                     WHERE b.nr_seq_analise = analise_p
                       AND b.nr_seq_grupo_auditor IS NULL
                     GROUP BY b.nr_seq_analise,
                              b.nr_seq_grupo_auditor
                   )
             ORDER BY nr_seq_ordem, ds_grupo;

        SELECT NVL(
                   SUM(
                       CASE
                           WHEN b.ie_tipo_acesso = 'A'
                           THEN TRUNC((NVL(b.dt_fim_acesso, SYSDATE) - b.dt_inicio_acesso) * 1440, 2)
                           ELSE 0
                       END
                   ),
                   0
               ),
               NVL(
                   SUM(
                       CASE
                           WHEN b.ie_tipo_acesso IS NULL OR b.ie_tipo_acesso <> 'A'
                           THEN TRUNC((NVL(b.dt_fim_acesso, SYSDATE) - b.dt_inicio_acesso) * 1440, 2)
                           ELSE 0
                       END
                   ),
                   0
               )
          INTO tempo_total_analise_p, tempo_total_visualizacao_p
          FROM pls_analise_log_acesso b
         WHERE b.nr_seq_analise = analise_p;
    END obter_dados_acesso_analise;

END interface_auditoria_contexto_pck;
/
