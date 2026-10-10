/* Projeção comum dos dados do protocolo usados pela auditoria. */
CREATE OR REPLACE VIEW interface_auditoria_protocolo_v AS
SELECT protocolo.nr_sequencia,
       protocolo.dt_recebimento,
       protocolo.dt_protocolo,
       protocolo.nr_protocolo_prestador,
       protocolo.dt_mes_competencia,
       SUBSTR(pls_obter_dados_prestador(protocolo.nr_seq_prestador, 'N'), 1, 255) nm_prestador,
       SUBSTR(pls_obter_dados_prestador(protocolo.nr_seq_prestador, 'CLA'), 1, 255) ds_classificacao_prestador,
       SUBSTR(obter_valor_dominio(1746, protocolo.ie_tipo_guia), 1, 255) ds_tipo_guia,
       SUBSTR(pls_obter_nome_congenere(protocolo.nr_seq_congenere), 1, 255) ds_congenere,
       protocolo.ie_apresentacao,
       protocolo.qt_contas_informadas,
       protocolo.vl_total_imp,
       protocolo.ie_guia_fisica,
       protocolo.ds_observacao,
       protocolo.ie_observacao_tiss,
       SUBSTR(obter_valor_dominio(3470, protocolo.ie_origem_protocolo), 1, 255) ds_origem_protocolo,
       protocolo.ie_status,
       SUBSTR(NVL((
           SELECT motivo.nr_sequencia || ' - ' || motivo.ds_motivo_cancelamento
             FROM pls_motivo_cancel_conta motivo
            WHERE motivo.nr_sequencia = protocolo.nr_seq_motivo_cancel
       ), ''), 1, 175) ds_motivo_cancelamento,
       protocolo.ds_motivo_canc,
       SUBSTR(pls_obter_dados_prestador(protocolo.nr_seq_prestador, 'UF'), 1, 2) sg_uf_prestador,
       SUBSTR(pls_obter_dados_prestador(protocolo.nr_seq_prestador, 'TP'), 1, 255) ds_tipo_prestador,
       protocolo.cd_versao_tiss,
       protocolo.nr_seq_lote_conta,
       protocolo.vl_cobrado,
       protocolo.vl_total,
       protocolo.vl_glosa,
       protocolo.vl_coparticipacao,
       protocolo.vl_pendente,
       protocolo.vl_total_beneficiario
  FROM pls_protocolo_conta protocolo;
/
