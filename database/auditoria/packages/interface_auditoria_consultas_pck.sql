/* Centraliza consultas de leitura do fluxo de auditoria. */
/* Os cursores retornam contexto técnico, beneficiário, protocolos, ocorrências e guias. */
CREATE OR REPLACE PACKAGE interface_auditoria_consultas_pck AS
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
    /* Retorna o grupo atual e os tempos exibidos no cabeçalho e rodapé da auditoria. */
    PROCEDURE obter_tempos_analise (nr_seq_analise_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_detalhe_protocolo (nr_seq_protocolo_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_protocolos_analise (analise_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_detalhes_grupos_analise (analise_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_dados_acesso_analise (
        analise_p IN NUMBER,
        log_acesso_p OUT SYS_REFCURSOR,
        resumo_grupos_p OUT SYS_REFCURSOR,
        tempo_total_analise_p OUT NUMBER,
        tempo_total_visualizacao_p OUT NUMBER
    );
    PROCEDURE obter_protocolo_conta (auditoria_p IN NUMBER, conta_p IN NUMBER, protocolo_p OUT NUMBER);
    PROCEDURE obter_ocorrencias (analise_p IN NUMBER, conta_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_observacao_glosa_ocorrencia (
        analise_p IN NUMBER,
        conta_p IN NUMBER,
        ocorrencia_p IN NUMBER,
        c1 OUT SYS_REFCURSOR
    );
    PROCEDURE pesquisar_prestadores (estabelecimento_p IN NUMBER, nome_p IN VARCHAR2, c1 OUT SYS_REFCURSOR);
    PROCEDURE pesquisar_beneficiarios (nome_p IN VARCHAR2, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_grupos_responsaveis (estabelecimento_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    /* Retorna os grupos ativos elegíveis para receber uma auditoria encaminhada. */
    PROCEDURE obter_grupos_encaminhamento (estabelecimento_p IN NUMBER, nr_seq_grupo_atual_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_guias_anteriores (analise_p IN NUMBER, segurado_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_honorarios (analise_p IN NUMBER, transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_honorarios_participantes (analise_p IN NUMBER, transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR);
END interface_auditoria_consultas_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_consultas_pck AS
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
    PROCEDURE obter_detalhe_protocolo (nr_seq_protocolo_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            SELECT protocolo.*
              FROM interface_auditoria_protocolo_v protocolo
             WHERE protocolo.nr_sequencia = nr_seq_protocolo_p;
    END;
    PROCEDURE obter_protocolos_analise (analise_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            WITH protocolos AS (
                SELECT conta.nr_seq_protocolo,
                       COUNT(DISTINCT conta.nr_sequencia) quantidade_contas
                  FROM pls_conta conta
                 WHERE conta.nr_seq_analise = analise_p
                   AND conta.nr_seq_protocolo IS NOT NULL
                 GROUP BY conta.nr_seq_protocolo
            )
            SELECT protocolo.*,
                   protocolos.quantidade_contas
              FROM protocolos
              JOIN interface_auditoria_protocolo_v protocolo
                ON protocolo.nr_sequencia = protocolos.nr_seq_protocolo
             ORDER BY protocolo.nr_sequencia;
    END;
    PROCEDURE obter_protocolo_conta (auditoria_p IN NUMBER, conta_p IN NUMBER, protocolo_p OUT NUMBER) IS
    BEGIN
      BEGIN SELECT nr_seq_protocolo INTO protocolo_p FROM pls_conta WHERE nr_sequencia=conta_p AND nr_seq_analise=auditoria_p; EXCEPTION WHEN NO_DATA_FOUND THEN protocolo_p:=NULL; END;
    END;
    PROCEDURE obter_ocorrencias (analise_p IN NUMBER, conta_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
      OPEN c1 FOR
        SELECT item.nr_sequencia,
               item.ie_situacao,
               item.ds_status,
               item.ds_glosa_ocorrencia,
               item.ds_tipo,
               item.cd_ocorrencia,
               item.nr_seq_conta_proc,
               item.nr_seq_conta_mat,
               item.nr_seq_proc_partic
          FROM w_pls_analise_glosa_ocor item
         WHERE item.nr_seq_conta = conta_p
           AND item.nr_seq_analise = analise_p
           AND (
               item.nr_seq_ocorrencia IS NULL
               OR EXISTS (
                   SELECT 1
                     FROM interface_ocorrencia_config configuracao
                    WHERE configuracao.nr_seq_ocorrencia = item.nr_seq_ocorrencia
                      AND configuracao.ie_tipo_ocorrencia = 'A'
                      AND configuracao.ie_habilitado = 'S'
               )
           )
         ORDER BY item.cd_ocorrencia,
                  item.nr_sequencia;
    END;
    PROCEDURE obter_observacao_glosa_ocorrencia (
        analise_p IN NUMBER,
        conta_p IN NUMBER,
        ocorrencia_p IN NUMBER,
        c1 OUT SYS_REFCURSOR
    ) IS
    BEGIN
      /* O/D selecionam, respectivamente, a observação e a documentação do cliente no Tasy. */
      OPEN c1 FOR
        SELECT CASE
                   WHEN item.nr_seq_ocor_benef IS NULL THEN
                       pls_obter_doc_obs_glosa_oc('G', item.nr_seq_conta_glosa, 'O')
                   ELSE
                       pls_obter_doc_obs_glosa_oc('O', item.nr_seq_ocor_benef, 'O')
               END ds_observacao,
               CASE
                   WHEN item.nr_seq_ocor_benef IS NULL THEN
                       pls_obter_doc_obs_glosa_oc('G', item.nr_seq_conta_glosa, 'D')
                   ELSE
                       pls_obter_doc_obs_glosa_oc('O', item.nr_seq_ocor_benef, 'D')
               END ds_documentacao_cliente
          FROM w_pls_analise_glosa_ocor item
         WHERE item.nr_sequencia = ocorrencia_p
           AND item.nr_seq_analise = analise_p
           AND item.nr_seq_conta = conta_p;
    END;
    PROCEDURE pesquisar_prestadores (estabelecimento_p IN NUMBER, nome_p IN VARCHAR2, c1 OUT SYS_REFCURSOR) IS
    BEGIN
      OPEN c1 FOR
        SELECT prestador.cd_prestador, a.nm_prestador
          FROM pls_prestador_pf_pj_v a
          JOIN pls_prestador prestador
            ON prestador.nr_sequencia = a.nr_sequencia
         WHERE a.cd_estabelecimento = estabelecimento_p
           AND UPPER(elimina_acentuacao(a.nm_prestador)) LIKE
               UPPER('%' || elimina_acentuacao(TRIM(nome_p)) || '%')
           AND a.ie_tipo_relacao <> 'F'
           AND a.ie_situacao = 'A'
           AND (a.dt_exclusao IS NULL OR a.dt_exclusao > SYSDATE)
         ORDER BY CASE
                      WHEN UPPER(elimina_acentuacao(a.nm_prestador)) LIKE
                           UPPER(elimina_acentuacao(TRIM(nome_p)) || '%') THEN 0
                      ELSE 1
                  END,
                  a.nm_prestador,
                  prestador.cd_prestador
         FETCH FIRST 10 ROWS ONLY;
    END;
    PROCEDURE pesquisar_beneficiarios (nome_p IN VARCHAR2, c1 OUT SYS_REFCURSOR) IS
    BEGIN
      OPEN c1 FOR SELECT (SELECT MAX(carteira.cd_usuario_plano) KEEP (DENSE_RANK FIRST ORDER BY carteira.ie_situacao, carteira.dt_inicio_vigencia DESC, carteira.nr_sequencia DESC) FROM pls_segurado_carteira carteira WHERE carteira.nr_seq_segurado=a.nr_sequencia), SUBSTR(obter_nome_pf(c.cd_pessoa_fisica),1,60) FROM pessoa_fisica c JOIN pls_segurado a ON a.cd_pessoa_fisica=c.cd_pessoa_fisica WHERE UPPER(c.nm_pessoa_pesquisa) LIKE UPPER('%'||elimina_acentuacao(TRIM(nome_p))||'%') ORDER BY CASE WHEN UPPER(c.nm_pessoa_pesquisa) LIKE UPPER(elimina_acentuacao(TRIM(nome_p))||'%') THEN 0 ELSE 1 END,SUBSTR(obter_nome_pf(c.cd_pessoa_fisica),1,60),a.nr_sequencia FETCH FIRST 10 ROWS ONLY;
    END;
    PROCEDURE obter_grupos_responsaveis (estabelecimento_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
      OPEN c1 FOR
        SELECT grupo.nr_sequencia,
               grupo.nm_grupo_auditor,
               configuracao.ie_papel
          FROM pls_grupo_auditor grupo
          JOIN pls_classif_grupo_auditor classificacao_core
            ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
           AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
           AND classificacao_core.ie_situacao = 'A'
          JOIN interface_classificacao_grupo_auditor classificacao
            ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
           AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
           AND classificacao.ie_situacao = 'A'
          LEFT JOIN interface_grupo_auditor_config configuracao
            ON configuracao.nr_seq_grupo_auditor = grupo.nr_sequencia
           AND configuracao.nr_seq_classificacao = grupo.nr_seq_classificacao
           AND configuracao.cd_estabelecimento = grupo.cd_estabelecimento
           AND configuracao.ie_situacao = 'A'
         WHERE grupo.ie_situacao = 'A'
           AND grupo.cd_estabelecimento = estabelecimento_p
         ORDER BY grupo.nm_grupo_auditor, grupo.nr_sequencia;
    END;
    /* Carrega a lista de destino da janela Enviar para outro grupo. */
    PROCEDURE obter_grupos_encaminhamento (estabelecimento_p IN NUMBER, nr_seq_grupo_atual_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
      OPEN c1 FOR
        SELECT a.nr_sequencia, a.nm_grupo_auditor
          FROM pls_grupo_auditor a
         WHERE ((a.ie_externo = 'A')
                OR (a.ie_externo IS NULL OR a.ie_externo = 'A')
                OR ((a.ie_externo IS NULL OR a.ie_externo IN ('N', 'S')) AND 'A' = 'A'))
           AND a.cd_estabelecimento = estabelecimento_p
           AND (NVL(a.nr_seq_classificacao, 0) = 0
                OR EXISTS (
                    SELECT 1
                      FROM pls_classif_grupo_auditor x
                     WHERE x.nr_sequencia = a.nr_seq_classificacao
                       AND NVL(x.ie_encaminhar_grupo, 'S') = 'S'))
           AND a.ie_situacao = 'A'
           AND a.ie_tipo_grupo IN ('A', 'AC')
           AND (a.ie_tipo = 'A' OR a.ie_tipo IS NULL OR 'A' = 'A')
           AND a.nr_sequencia <> nr_seq_grupo_atual_p
         ORDER BY a.nm_grupo_auditor;
    END;
    PROCEDURE obter_guias_anteriores (analise_p IN NUMBER, segurado_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
      OPEN c1 FOR
      WITH guias AS (SELECT a.nr_sequencia nr_seq_conta,SUBSTR(pls_obter_dados_prestador(a.nr_seq_prestador_exec,'N'),1,255) nm_prestador_exec,TRUNC(a.dt_atendimento_referencia) dt_atendimento_referencia,(SELECT SUBSTR(x.ds_valor_dominio,1,255) FROM valor_dominio_v x WHERE x.cd_dominio=1746 AND x.vl_dominio=a.ie_tipo_guia) ie_tipo_conta,a.cd_guia,SUBSTR(obter_valor_dominio(3783,analise.ie_status),1,255) situacao FROM pls_conta a JOIN pls_protocolo_conta b ON a.nr_seq_protocolo=b.nr_sequencia LEFT JOIN pls_analise_conta analise ON analise.nr_sequencia=a.nr_seq_analise WHERE a.nr_seq_segurado=segurado_p AND (a.nr_seq_analise<>analise_p OR a.nr_seq_analise IS NULL)), totais AS (SELECT item.nr_seq_conta,COUNT(*) qtd_itens,SUM(item.vl_original) vl_original,SUM(item.vl_vigente) vl_vigente FROM (SELECT proc.nr_seq_conta,proc.vl_procedimento_imp vl_original,proc.vl_liberado vl_vigente FROM pls_conta_proc proc JOIN guias guia ON guia.nr_seq_conta=proc.nr_seq_conta UNION ALL SELECT mat.nr_seq_conta,mat.vl_material_imp,mat.vl_liberado FROM pls_conta_mat mat JOIN guias guia ON guia.nr_seq_conta=mat.nr_seq_conta) item GROUP BY item.nr_seq_conta)
      SELECT guia.nr_seq_conta,guia.nm_prestador_exec,guia.dt_atendimento_referencia,guia.ie_tipo_conta,guia.cd_guia,guia.situacao,NVL(total.vl_original,0),NVL(total.vl_vigente,0),NVL(total.vl_original,0)-NVL(total.vl_vigente,0),NVL(total.qtd_itens,0) FROM guias guia LEFT JOIN totais total ON total.nr_seq_conta=guia.nr_seq_conta ORDER BY guia.nr_seq_conta;
    END;
    PROCEDURE obter_honorarios (analise_p IN NUMBER, transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
      OPEN c1 FOR
        SELECT a.nr_sequencia nr_seq_honorario,
               a.nr_seq_conta,
               COALESCE(guia.cd_guia, conta.cd_guia, TO_CHAR(a.nr_seq_guia)) cd_guia,
               a.nr_seq_conta_proc,
               procedimento_conta_item.ie_via_acesso cd_via_acesso,
               SUBSTR(obter_valor_dominio(1268, procedimento_conta_item.ie_via_acesso), 1, 255) ds_via_acesso,
               SUBSTR(obter_valor_dominio(1834, procedimento_conta_item.ie_tecnica_utilizada), 1, 255) ds_tecnica_utilizada,
               a.cd_procedimento,
               a.ds_item ds_procedimento,
               a.nm_prestador_exec,
               a.cd_grau_partic_tiss,
               a.ds_grau_partic,
               a.nr_seq_proc_partic,
               a.qt_apresentada,
               a.qt_liberado,
               CASE
                 WHEN NVL(a.ie_status_item, 'X') IN ('S', 'L') THEN NVL(a.qt_apresentada, 0)
                 ELSE 0
               END qt_resumo_item_cobrado,
               CASE
                 WHEN NVL(a.ie_status_item, 'X') IN ('S', 'L') THEN
                   NVL(a.qt_apresentada, 0) - NVL(a.qt_liberado, 0)
                 ELSE 0
               END qt_resumo_item_glosado,
               CASE
                 WHEN NVL(a.ie_status_item, 'X') IN ('S', 'L') THEN NVL(a.qt_liberado, 0)
                 ELSE 0
               END qt_resumo_item_autorizado,
               NVL(a.vl_liberado_hi, 0) + NVL(a.vl_glosa_hi, 0) vl_apresentado_hi,
               NVL(a.vl_glosa_hi, 0) vl_glosa_hi,
               NVL(a.vl_liberado_hi, 0) vl_liberado_hi,
               (SELECT COUNT(1)
                  FROM pls_ocorrencia_benef o
                 WHERE o.nr_seq_conta_proc = a.nr_seq_conta_proc
                   AND NVL(o.nr_seq_proc_partic, -1) = NVL(a.nr_seq_proc_partic, -1)) qt_ocorrencias
          FROM w_pls_analise_item a
          INNER JOIN pls_conta conta ON conta.nr_sequencia = a.nr_seq_conta
          LEFT JOIN pls_conta_proc procedimento_conta_item
            ON procedimento_conta_item.nr_sequencia = a.nr_seq_conta_proc
          LEFT JOIN pls_guia_plano guia ON guia.nr_sequencia = COALESCE(a.nr_seq_guia, conta.nr_seq_guia)
         WHERE a.nr_seq_analise = analise_p
           AND a.nr_id_transacao = transacao_p
           AND a.ie_tipo_despesa = '1'
           AND a.ie_tipo_linha = 'IC'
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
           )
         ORDER BY a.nr_ordem_1, a.nr_ordem_2;
    END;

    PROCEDURE obter_honorarios_participantes (analise_p IN NUMBER, transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
      OPEN c1 FOR
        WITH honorarios AS (
          SELECT a.nr_seq_conta_proc,
                 MIN(a.nr_ordem_1) nr_ordem_1,
                 MIN(a.nr_ordem_2) nr_ordem_2
            FROM w_pls_analise_item a
            JOIN pls_conta_proc procedimento_conta
              ON procedimento_conta.nr_sequencia = a.nr_seq_conta_proc
            JOIN procedimento proc
              ON proc.cd_procedimento = procedimento_conta.cd_procedimento
           WHERE a.nr_seq_analise = analise_p
             AND a.nr_id_transacao = transacao_p
             AND a.ie_tipo_despesa = '1'
             AND a.ie_tipo_linha = 'IC'
             AND a.nr_seq_conta_proc IS NOT NULL
             AND proc.nr_seq_grupo_rec = (
                 SELECT TO_NUMBER(configuracao.vl_configuracao)
                   FROM interface_configuracao configuracao
                  WHERE configuracao.cd_configuracao = 'GRUPO_RECEITA_HONORARIOS'
             )
           GROUP BY a.nr_seq_conta_proc
        )
        SELECT honorario.nr_seq_conta_proc,
               participante.nr_sequencia nr_seq_participante,
               participante.nr_seq_grau_partic,
               grau.ds_grau_participacao,
               participante.nm_medico_executor_imp,
               COALESCE(
                 CAST(participante.cd_prestador_imp AS VARCHAR2(40)),
                 CAST(participante.nr_cpf_imp AS VARCHAR2(40)),
                 CAST(participante.cd_cgc_imp AS VARCHAR2(40)),
                 CAST(participante.cd_medico_imp AS VARCHAR2(40))
               ) cd_operadora_cpf,
               COALESCE(conselho.sg_conselho, participante.sg_conselho_imp) sg_conselho,
               CAST(participante.nr_crm_imp AS VARCHAR2(40)) nr_conselho,
               participante.uf_crm_imp uf_conselho,
               cbo.ds_cbo ds_especialidade,
               CAST(cbo.cd_cbo AS VARCHAR2(40)) cd_cbo
          FROM honorarios honorario
          JOIN pls_proc_participante participante
            ON participante.nr_seq_conta_proc = honorario.nr_seq_conta_proc
          LEFT JOIN pls_grau_participacao grau
            ON grau.nr_sequencia = participante.nr_seq_grau_partic
          LEFT JOIN conselho_profissional conselho
            ON conselho.nr_sequencia = participante.nr_seq_conselho
          LEFT JOIN cbo_saude cbo
            ON cbo.nr_sequencia = participante.nr_seq_cbo_saude
         ORDER BY honorario.nr_ordem_1,
                  honorario.nr_ordem_2,
                  participante.nr_seq_grau_partic,
                  participante.nr_sequencia;
    END;
END interface_auditoria_consultas_pck;
/
