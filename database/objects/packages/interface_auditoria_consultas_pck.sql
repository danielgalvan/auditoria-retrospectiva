/* Centraliza consultas de leitura usadas pelas telas de auditoria e intercâmbio. */
/* Os cursores retornam contexto técnico, lote, beneficiário, protocolo, ocorrências, catálogos e guias. */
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
    PROCEDURE obter_intercambio_conta (nr_seq_analise_p IN NUMBER, nr_seq_conta_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_intercambio_procedimentos (nr_seq_analise_p IN NUMBER, nr_seq_conta_p IN NUMBER, nr_id_transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_intercambio_origens (c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_intercambio_medicos (c1 OUT SYS_REFCURSOR);
    PROCEDURE pesquisar_intercambio_procedimentos (ie_origem_p IN VARCHAR2, termo_p IN VARCHAR2, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_detalhe_protocolo (nr_seq_protocolo_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_protocolos_analise (analise_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_anexos_analise (analise_p IN NUMBER, nr_seq_anexo_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_protocolo_conta (auditoria_p IN NUMBER, conta_p IN NUMBER, protocolo_p OUT NUMBER);
    PROCEDURE obter_ocorrencias (analise_p IN NUMBER, conta_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE pesquisar_prestadores (estabelecimento_p IN NUMBER, nome_p IN VARCHAR2, c1 OUT SYS_REFCURSOR);
    PROCEDURE pesquisar_beneficiarios (nome_p IN VARCHAR2, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_grupos_responsaveis (estabelecimento_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    /* Retorna os grupos ativos elegíveis para receber uma auditoria encaminhada. */
    PROCEDURE obter_grupos_encaminhamento (estabelecimento_p IN NUMBER, nr_seq_grupo_atual_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_guias_anteriores (analise_p IN NUMBER, segurado_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_honorarios (analise_p IN NUMBER, transacao_p IN NUMBER, conta_p IN NUMBER, c1 OUT SYS_REFCURSOR);
    PROCEDURE pesquisar_auditores_mensagem (termo_p IN VARCHAR2, c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_tipos_auditor_mensagem (c1 OUT SYS_REFCURSOR);
    PROCEDURE obter_ufs_conselho_mensagem (c1 OUT SYS_REFCURSOR);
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
    PROCEDURE obter_intercambio_conta (nr_seq_analise_p IN NUMBER, nr_seq_conta_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR SELECT conta.ie_status,conta.dt_inicio_faturamento,conta.dt_fim_faturamento,conta.dt_entrada,conta.dt_alta,conta.nr_seq_guia,seg.cd_cad_benef,SUBSTR(pls_obter_dados_segurado(conta.nr_seq_segurado,'N'),1,255),SUBSTR(pls_obter_idade_segurado(conta.nr_seq_segurado,SYSDATE,'D'),1,30) FROM pls_conta conta LEFT JOIN pls_segurado seg ON seg.nr_sequencia=conta.nr_seq_segurado WHERE conta.nr_sequencia=nr_seq_conta_p AND conta.nr_seq_analise=nr_seq_analise_p;
    END;
    PROCEDURE obter_intercambio_procedimentos (nr_seq_analise_p IN NUMBER, nr_seq_conta_p IN NUMBER, nr_id_transacao_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR SELECT item.cd_procedimento,procedimento.ds_procedimento,item.dt_item,item.ie_origem_proced,SUBSTR(NVL(obter_valor_dominio(30,item.ie_origem_proced),''),1,255) FROM w_pls_analise_item item LEFT JOIN procedimento ON procedimento.cd_procedimento=item.cd_procedimento AND procedimento.ie_origem_proced=item.ie_origem_proced WHERE item.nr_seq_analise=nr_seq_analise_p AND item.nr_id_transacao=nr_id_transacao_p AND item.nr_seq_conta=nr_seq_conta_p AND item.ie_tipo_despesa='1' AND item.ie_tipo_linha='IC' AND item.nr_seq_conta_proc IS NOT NULL AND item.nr_seq_proc_partic IS NULL ORDER BY item.nr_ordem_1,item.nr_ordem_2;
    END;
    PROCEDURE obter_intercambio_origens (c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR SELECT vl_dominio,ds_valor_dominio FROM valor_dominio WHERE cd_dominio=30 AND ie_situacao='A' AND vl_dominio IN ('1','5','4','2','3','7','8') ORDER BY ds_valor_dominio;
    END;
    PROCEDURE obter_intercambio_medicos (c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            WITH medicos AS (
                SELECT SUBSTR(obter_nome_usuario(membro.nm_usuario_exec), 1, 80) ds,
                       membro.nr_sequencia cd,
                       membro.ie_situacao,
                       grupo_config.ie_papel ie_papel_grupo,
                       ROW_NUMBER() OVER (
                           PARTITION BY membro.nm_usuario_exec
                           ORDER BY membro.nr_sequencia
                       ) rn
                  FROM pls_membro_grupo_aud membro
                  JOIN pls_grupo_auditor grupo
                    ON grupo.nr_sequencia = membro.nr_seq_grupo
                   AND grupo.ie_situacao = 'A'
                  JOIN pls_classif_grupo_auditor classificacao_core
                    ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
                   AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
                   AND classificacao_core.ie_situacao = 'A'
                  JOIN interface_classificacao_grupo_auditor classificacao
                    ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
                   AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
                   AND classificacao.ie_situacao = 'A'
                  JOIN interface_grupo_auditor_config grupo_config
                    ON grupo_config.nr_seq_grupo_auditor = grupo.nr_sequencia
                   AND grupo_config.nr_seq_classificacao = grupo.nr_seq_classificacao
                   AND grupo_config.cd_estabelecimento = grupo.cd_estabelecimento
                   AND grupo_config.ie_situacao = 'A'
            )
            SELECT medico.ds,
                   medico.cd,
                   medico.ie_situacao
              FROM medicos medico
              JOIN interface_medico_intercambio_config configuracao
                ON configuracao.nr_seq_membro_grupo = medico.cd
               AND configuracao.ie_ativo = 'S'
             WHERE medico.rn = 1
               AND NVL(configuracao.ie_papel, medico.ie_papel_grupo) = 'M'
             ORDER BY medico.ds;
    END;
    PROCEDURE pesquisar_intercambio_procedimentos (ie_origem_p IN VARCHAR2, termo_p IN VARCHAR2, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR SELECT cd_procedimento,ds_procedimento FROM procedimento WHERE ie_origem_proced=ie_origem_p AND ie_situacao='A' AND (UPPER(ds_procedimento) LIKE '%'||UPPER(termo_p)||'%' OR UPPER(cd_procedimento) LIKE '%'||UPPER(termo_p)||'%') ORDER BY ds_procedimento,cd_procedimento FETCH FIRST 20 ROWS ONLY;
    END;
    PROCEDURE obter_detalhe_protocolo (nr_seq_protocolo_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR SELECT a.nr_sequencia,a.dt_recebimento,a.dt_protocolo,a.nr_protocolo_prestador,a.dt_mes_competencia,
          SUBSTR(pls_obter_dados_prestador(a.nr_seq_prestador,'N'),1,255),SUBSTR(pls_obter_dados_prestador(a.nr_seq_prestador,'CLA'),1,255),SUBSTR(obter_valor_dominio(1746,a.ie_tipo_guia),1,255),SUBSTR(pls_obter_nome_congenere(a.nr_seq_congenere),1,255),a.ie_apresentacao,a.qt_contas_informadas,a.vl_total_imp,a.ie_guia_fisica,a.ds_observacao,a.ie_observacao_tiss,SUBSTR(obter_valor_dominio(3470,a.ie_origem_protocolo),1,255),a.ie_status,SUBSTR(NVL((SELECT x.nr_sequencia||' - '||x.ds_motivo_cancelamento FROM pls_motivo_cancel_conta x WHERE x.nr_sequencia=a.nr_seq_motivo_cancel),''),1,175),a.ds_motivo_canc,SUBSTR(pls_obter_dados_prestador(a.nr_seq_prestador,'UF'),1,2),SUBSTR(pls_obter_dados_prestador(a.nr_seq_prestador,'TP'),1,255),a.cd_versao_tiss,a.nr_seq_lote_conta,a.vl_cobrado,a.vl_total,a.vl_glosa,a.vl_coparticipacao,a.vl_pendente,a.vl_total_beneficiario FROM pls_protocolo_conta a WHERE a.nr_sequencia=nr_seq_protocolo_p;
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
            SELECT a.nr_sequencia,
                   a.dt_recebimento,
                   a.dt_protocolo,
                   a.nr_protocolo_prestador,
                   a.dt_mes_competencia,
                   SUBSTR(pls_obter_dados_prestador(a.nr_seq_prestador, 'N'), 1, 255),
                   SUBSTR(pls_obter_dados_prestador(a.nr_seq_prestador, 'CLA'), 1, 255),
                   SUBSTR(obter_valor_dominio(1746, a.ie_tipo_guia), 1, 255),
                   SUBSTR(pls_obter_nome_congenere(a.nr_seq_congenere), 1, 255),
                   a.ie_apresentacao,
                   a.qt_contas_informadas,
                   a.vl_total_imp,
                   a.ie_guia_fisica,
                   a.ds_observacao,
                   a.ie_observacao_tiss,
                   SUBSTR(obter_valor_dominio(3470, a.ie_origem_protocolo), 1, 255),
                   a.ie_status,
                   SUBSTR(NVL((
                       SELECT x.nr_sequencia || ' - ' || x.ds_motivo_cancelamento
                         FROM pls_motivo_cancel_conta x
                        WHERE x.nr_sequencia = a.nr_seq_motivo_cancel
                   ), ''), 1, 175),
                   a.ds_motivo_canc,
                   SUBSTR(pls_obter_dados_prestador(a.nr_seq_prestador, 'UF'), 1, 2),
                   SUBSTR(pls_obter_dados_prestador(a.nr_seq_prestador, 'TP'), 1, 255),
                   a.cd_versao_tiss,
                   a.nr_seq_lote_conta,
                   a.vl_cobrado,
                   a.vl_total,
                   a.vl_glosa,
                   a.vl_coparticipacao,
                   a.vl_pendente,
                   a.vl_total_beneficiario,
                   protocolos.quantidade_contas
              FROM protocolos
              JOIN pls_protocolo_conta a
                ON a.nr_sequencia = protocolos.nr_seq_protocolo
             ORDER BY a.nr_sequencia;
    END;
    PROCEDURE obter_anexos_analise (analise_p IN NUMBER, nr_seq_anexo_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            SELECT anexo.nr_sequencia,
                   anexo.dt_anexo,
                   anexo.ds_arquivo
              FROM pls_analise_conta_anexo anexo
             WHERE anexo.nr_seq_analise = analise_p
               AND (nr_seq_anexo_p IS NULL OR anexo.nr_sequencia = nr_seq_anexo_p)
             ORDER BY anexo.dt_anexo DESC NULLS LAST, anexo.nr_sequencia DESC;
    END;
    PROCEDURE obter_protocolo_conta (auditoria_p IN NUMBER, conta_p IN NUMBER, protocolo_p OUT NUMBER) IS
    BEGIN
      BEGIN SELECT nr_seq_protocolo INTO protocolo_p FROM pls_conta WHERE nr_sequencia=conta_p AND nr_seq_analise=auditoria_p; EXCEPTION WHEN NO_DATA_FOUND THEN protocolo_p:=NULL; END;
    END;
    PROCEDURE obter_ocorrencias (analise_p IN NUMBER, conta_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
      OPEN c1 FOR SELECT nr_sequencia,ie_situacao,ds_status,ds_glosa_ocorrencia FROM w_pls_analise_glosa_ocor WHERE nr_seq_conta=conta_p AND nr_seq_analise=analise_p ORDER BY cd_ocorrencia,nr_sequencia;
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
    PROCEDURE obter_honorarios (analise_p IN NUMBER, transacao_p IN NUMBER, conta_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
      OPEN c1 FOR
        SELECT a.nr_sequencia nr_seq_honorario,
               a.nr_seq_conta,
               COALESCE(guia.cd_guia, conta.cd_guia, TO_CHAR(a.nr_seq_guia)) cd_guia,
               a.nr_seq_conta_proc,
               a.cd_procedimento,
               a.ds_item ds_procedimento,
               a.nm_prestador_exec,
               a.cd_grau_partic_tiss,
               a.ds_grau_partic,
               a.qt_liberado,
               NVL(a.vl_liberado_hi, 0) + NVL(a.vl_glosa_hi, 0) vl_apresentado_hi,
               NVL(a.vl_glosa_hi, 0) vl_glosa_hi,
               NVL(a.vl_liberado_hi, 0) vl_liberado_hi,
               (SELECT COUNT(1)
                  FROM pls_ocorrencia_benef o
                 WHERE o.nr_seq_conta_proc = a.nr_seq_conta_proc
                   AND o.nr_seq_proc_partic IS NULL) qt_ocorrencias
          FROM w_pls_analise_item a
          INNER JOIN pls_conta conta ON conta.nr_sequencia = a.nr_seq_conta
          LEFT JOIN pls_guia_plano guia ON guia.nr_sequencia = COALESCE(a.nr_seq_guia, conta.nr_seq_guia)
         WHERE a.nr_seq_analise = analise_p
           AND a.nr_id_transacao = transacao_p
           AND a.nr_seq_conta = conta_p
           AND a.ie_tipo_despesa = '1'
           AND a.ie_tipo_linha = 'IC'
           AND a.nr_seq_conta_proc IS NOT NULL
           AND a.nr_seq_proc_partic IS NULL
           AND NVL(a.vl_liberado_hi, 0) > 0
         ORDER BY a.nr_ordem_1, a.nr_ordem_2;
    END;
    PROCEDURE pesquisar_auditores_mensagem (termo_p IN VARCHAR2, c1 OUT SYS_REFCURSOR) IS
    BEGIN
      OPEN c1 FOR SELECT value,label,council_number,council_uf FROM (SELECT DISTINCT a.cd_pessoa_fisica value,SUBSTR(obter_nome_pf(a.cd_pessoa_fisica),1,60) label,SUBSTR(obter_dados_medico(a.cd_pessoa_fisica,'CRM'),1,255) council_number,SUBSTR(obter_dados_medico(a.cd_pessoa_fisica,'UFCRM'),1,255) council_uf FROM pessoa_fisica a JOIN medico b ON b.cd_pessoa_fisica=a.cd_pessoa_fisica WHERE b.ie_situacao='A' AND b.ie_corpo_clinico<>'X' AND b.ie_corpo_assist<>'X' AND (TO_CHAR(a.cd_pessoa_fisica)=TRIM(termo_p) OR UPPER(elimina_acentuacao(obter_nome_pf(a.cd_pessoa_fisica))) LIKE '%'||UPPER(elimina_acentuacao(TRIM(termo_p)))||'%') ORDER BY label) WHERE ROWNUM<=15;
    END;
    PROCEDURE obter_tipos_auditor_mensagem (c1 OUT SYS_REFCURSOR) IS
    BEGIN OPEN c1 FOR SELECT vl_dominio,SUBSTR(ds_valor_dominio,1,255) FROM valor_dominio WHERE cd_dominio=18108 AND ie_situacao='A' ORDER BY ds_valor_dominio; END;
    PROCEDURE obter_ufs_conselho_mensagem (c1 OUT SYS_REFCURSOR) IS
    BEGIN OPEN c1 FOR SELECT vl_dominio,SUBSTR(obter_valor_dominio(cd_dominio,vl_dominio),1,254) FROM valor_dominio WHERE cd_dominio=50 AND obter_se_apresenta_dominio(50,vl_dominio)='S' ORDER BY vl_dominio; END;
END interface_auditoria_consultas_pck;
/
