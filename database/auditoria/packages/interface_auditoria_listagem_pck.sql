/* Fornece a listagem principal de auditorias para a tela de pesquisa. */
/* Interpreta filtros recebidos em CLOB, calcula status/grupo/responsável e elimina duplicidades. */
CREATE OR REPLACE PACKAGE interface_auditoria_listagem_pck AS
    /* Retorna a listagem filtrada de auditorias para a tela inicial. */
    PROCEDURE obter(p_filtros IN CLOB, p_cursor OUT SYS_REFCURSOR);
END interface_auditoria_listagem_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_listagem_pck AS
    PROCEDURE obter(p_filtros IN CLOB, p_cursor OUT SYS_REFCURSOR) IS
        v_nr_seq_analise NUMBER := JSON_VALUE(p_filtros, '$.nr_seq_analise' RETURNING NUMBER NULL ON ERROR);
        v_grupo NUMBER := JSON_VALUE(p_filtros, '$.responsible_group' RETURNING NUMBER NULL ON ERROR);
        v_batch NUMBER := JSON_VALUE(p_filtros, '$.batch_number' RETURNING NUMBER NULL ON ERROR);
        v_protocol NUMBER := JSON_VALUE(p_filtros, '$.batch_protocol' RETURNING NUMBER NULL ON ERROR);
        v_beneficiary VARCHAR2(80) := JSON_VALUE(p_filtros, '$.beneficiary_code' RETURNING VARCHAR2(80));
        v_status VARCHAR2(100) := JSON_VALUE(p_filtros, '$.audit_status' RETURNING VARCHAR2(100));
        v_guide_type VARCHAR2(255) := JSON_VALUE(p_filtros, '$.guide_type' RETURNING VARCHAR2(255));
        v_operator_guide VARCHAR2(255) := JSON_VALUE(p_filtros, '$.operator_guide' RETURNING VARCHAR2(255));
        v_provider VARCHAR2(255) := JSON_VALUE(p_filtros, '$.provider_name' RETURNING VARCHAR2(255));
        v_beneficiary_name VARCHAR2(255) := JSON_VALUE(p_filtros, '$.beneficiary_name' RETURNING VARCHAR2(255));
        v_origin VARCHAR2(255) := JSON_VALUE(p_filtros, '$.analysis_origin' RETURNING VARCHAR2(255));
        v_responsibility VARCHAR2(20) := NVL(JSON_VALUE(p_filtros, '$.auditor_responsibility' RETURNING VARCHAR2(20)), 'all');
        v_username VARCHAR2(255) := JSON_VALUE(p_filtros, '$.current_username' RETURNING VARCHAR2(255));
        v_value_from NUMBER := JSON_VALUE(p_filtros, '$.original_value_from' RETURNING NUMBER NULL ON ERROR);
        v_value_to NUMBER := JSON_VALUE(p_filtros, '$.original_value_to' RETURNING NUMBER NULL ON ERROR);
        v_date_filter VARCHAR2(30) := JSON_VALUE(p_filtros, '$.date_filter' RETURNING VARCHAR2(30));
        v_date_from DATE := TO_DATE(JSON_VALUE(p_filtros, '$.date_from' RETURNING VARCHAR2(20)), 'YYYY-MM-DD');
        v_date_to DATE := TO_DATE(JSON_VALUE(p_filtros, '$.date_to' RETURNING VARCHAR2(20)), 'YYYY-MM-DD');
        v_release_alert NUMBER := NVL(JSON_VALUE(p_filtros, '$.release_audit_alert' RETURNING NUMBER NULL ON ERROR), 0);
        v_origin_scope VARCHAR2(30) := JSON_VALUE(p_filtros, '$.analysis_origin_scope' RETURNING VARCHAR2(30));
    BEGIN
        OPEN p_cursor FOR
            WITH latest AS (
                SELECT a.*, ROW_NUMBER() OVER (PARTITION BY a.nr_sequencia ORDER BY a.nr_id_transacao DESC) rn
                  FROM pls_analise_conta_temp a
            ), grupos_tecnicos AS (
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
                 WHERE grupo.ie_situacao = 'A'
            ), current_group AS (
                SELECT g.*, ROW_NUMBER() OVER (PARTITION BY g.nr_seq_analise, g.nr_seq_grupo ORDER BY g.nr_sequencia DESC) rn
                  FROM pls_auditoria_conta_grupo g
            ), base AS (
                SELECT a.*, g.nm_auditor_atual, g.nr_seq_grupo nr_seq_grupo_atual,
                       g.dt_inicio_analise dt_inicio_grupo, g.dt_final_analise dt_fim_grupo,
                       pa.dt_liberacao_analise,
                       ga.nm_grupo_auditor,
                       CASE
                         WHEN ga.nr_sequencia IN (SELECT nr_sequencia FROM grupos_tecnicos) THEN 'SITUACAO_ANALISE'
                         WHEN EXISTS (
                             SELECT 1
                               FROM pls_auditoria_conta_grupo tg
                              WHERE tg.nr_seq_analise = a.nr_sequencia
                                AND tg.nr_seq_grupo IN (SELECT nr_sequencia FROM grupos_tecnicos)
                                AND tg.dt_liberacao IS NOT NULL
                         ) THEN 'AUDITORIA_TECNICA_FINALIZADA'
                         ELSE 'ETAPA_ANTERIOR_AUDITORIA_TECNICA'
                       END tipo_situacao
                  FROM latest a
                  LEFT JOIN current_group g ON g.nr_seq_analise=a.nr_sequencia AND g.nr_seq_grupo=a.nr_seq_grupo_auditor AND g.rn=1
                  LEFT JOIN pls_grupo_auditor ga ON ga.nr_sequencia=g.nr_seq_grupo
                  LEFT JOIN pls_analise_conta pa ON pa.nr_sequencia=a.nr_sequencia
                 WHERE a.rn=1
            )
            SELECT b.nr_sequencia nr_seq_analise, b.nr_id_transacao,
                   CASE WHEN b.nm_auditor_atual IS NULL THEN NULL ELSE obter_desc_usuario(b.nm_auditor_atual) END responsavel,
                   b.nr_seq_lote_protocolo lote, b.nr_seq_protocolo protocolo, b.cd_guia guia_operadora,
                   SUBSTR(obter_valor_dominio(1746,b.ie_tipo_guia),1,255) tipo,
                   CASE WHEN UPPER(SUBSTR(obter_valor_dominio(1746,b.ie_tipo_guia),1,255)) LIKE '%INTERNA%' THEN 'CONTA DE INTERNAÇÃO' ELSE 'CONTA AMBULATORIAL' END tipo_conta,
                   b.ds_origem_analise origem_analise, b.nr_seq_grupo_atual,
                   b.nm_grupo_auditor grupo_responsavel, b.nm_prestador_f prestador, b.nm_segurado beneficiario,
                   (SELECT MAX(carteira.cd_usuario_plano)
                      KEEP (DENSE_RANK FIRST ORDER BY carteira.ie_situacao,
                                                       carteira.dt_inicio_vigencia DESC,
                                                       carteira.nr_sequencia DESC)
                      FROM pls_segurado_carteira carteira
                     WHERE carteira.nr_seq_segurado = b.nr_seq_segurado) card_number,
                   b.dt_analise dt_recebimento, b.dt_inicio_grupo dt_inicio,
                   b.dt_liberacao_analise dt_fim, b.ds_vl_apresentado vl_apresentado, b.vl_acatado vl_calculado,
                   b.vl_recursado vl_glosa, b.vl_liberado,
                   CASE b.tipo_situacao WHEN 'SITUACAO_ANALISE' THEN SUBSTR(obter_valor_dominio(3783,b.ie_status),1,255) WHEN 'AUDITORIA_TECNICA_FINALIZADA' THEN 'Auditoria técnica finalizada' ELSE 'Em etapa anterior à auditoria técnica' END status,
                   b.dt_prazo_analise dt_prazo, b.ie_origem_analise tipo_beneficiario,
                   b.dt_atendimento
              FROM base b
             WHERE (v_nr_seq_analise IS NULL OR b.nr_sequencia=v_nr_seq_analise)
               AND (v_grupo IS NULL OR b.nr_seq_grupo_atual=v_grupo)
               AND (v_batch IS NULL OR b.nr_seq_lote_protocolo=v_batch)
               AND (v_protocol IS NULL OR b.nr_seq_protocolo=v_protocol)
               AND (v_beneficiary IS NULL OR EXISTS (
                    SELECT 1
                      FROM pls_segurado_carteira carteira
                     WHERE carteira.nr_seq_segurado = b.nr_seq_segurado
                       AND carteira.cd_usuario_plano = TRIM(v_beneficiary)
               ))
               AND (v_guide_type IS NULL OR SUBSTR(obter_valor_dominio(1746,b.ie_tipo_guia),1,255)=v_guide_type)
               AND (v_operator_guide IS NULL OR b.cd_guia=v_operator_guide)
               AND (v_provider IS NULL OR UPPER(b.nm_prestador_f) LIKE '%'||UPPER(v_provider)||'%')
               AND (v_beneficiary_name IS NULL OR UPPER(b.nm_segurado) LIKE '%'||UPPER(v_beneficiary_name)||'%')
               AND (v_origin IS NULL OR b.ds_origem_analise=v_origin)
               AND (v_origin_scope IS NULL OR v_origin_scope='all' OR (v_origin_scope='interchange' AND b.ie_origem_analise=3) OR (v_origin_scope='local' AND b.ie_origem_analise IN (1,2,4,5,6,7,8)))
               AND (v_value_from IS NULL OR b.ds_vl_apresentado>=v_value_from)
               AND (v_value_to IS NULL OR b.ds_vl_apresentado<=v_value_to)
               AND (v_release_alert=0 OR b.dt_prazo_analise < TRUNC(SYSDATE)+1)
               AND (v_date_filter IS NULL OR v_date_from IS NULL OR CASE v_date_filter WHEN 'receivedDate' THEN b.dt_analise WHEN 'startDate' THEN b.dt_analise WHEN 'endDate' THEN b.dt_liberacao_analise WHEN 'deadlineDate' THEN b.dt_prazo_analise END >= v_date_from)
               AND (v_date_filter IS NULL OR v_date_to IS NULL OR CASE v_date_filter WHEN 'receivedDate' THEN b.dt_analise WHEN 'startDate' THEN b.dt_analise WHEN 'endDate' THEN b.dt_liberacao_analise WHEN 'deadlineDate' THEN b.dt_prazo_analise END < v_date_to+1)
               AND (v_status IS NULL OR (b.tipo_situacao='SITUACAO_ANALISE' AND SUBSTR(obter_valor_dominio(3783,b.ie_status),1,255)=v_status) OR (b.tipo_situacao=v_status))
               AND (v_responsibility='all' OR (v_responsibility='mine' AND UPPER(TRIM(b.nm_auditor_atual))=UPPER(TRIM(v_username))) OR (v_responsibility='assigned' AND b.nm_auditor_atual IS NOT NULL) OR (v_responsibility='unassigned' AND b.nm_auditor_atual IS NULL))
             ORDER BY b.dt_analise DESC;
    END obter;
END interface_auditoria_listagem_pck;
/
