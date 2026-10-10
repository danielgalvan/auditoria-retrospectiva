/* Encapsula o fluxo de mensagens entre operadoras da auditoria. */
/* Persiste, consulta, envia, responde e exclui mensagens, transmissões e seus logs dependentes. */
CREATE OR REPLACE PACKAGE interface_auditoria_mensagens_operadoras_pck AS
 /* Cria resposta para uma mensagem recebida. */
 PROCEDURE responder(p_recebida IN NUMBER,p_usuario IN VARCHAR2,p_estab IN NUMBER);
 /* Envia mensagem pendente e retorna transmissão, status e resposta Tasy. */
 PROCEDURE enviar(p_seq IN NUMBER,p_usuario IN VARCHAR2,p_estab IN NUMBER,p_transmissao OUT NUMBER,p_status OUT VARCHAR2,p_resposta OUT CLOB);
 /* Exclui mensagem e transmissões/logs dependentes. */
 PROCEDURE excluir(p_seq IN NUMBER);
 /* Persiste nova mensagem entre operadoras e retorna sua sequência. */
 PROCEDURE criar(p_payload IN CLOB,p_usuario IN VARCHAR2,p_estab IN NUMBER,p_seq OUT NUMBER);
 /* Altera os dados de uma mensagem ainda editável. */
 PROCEDURE alterar(p_seq IN NUMBER,p_payload IN CLOB,p_usuario IN VARCHAR2);
 /* Lista mensagens enviadas ou recebidas no escopo solicitado. */
 PROCEDURE obter(p_auditoria IN NUMBER,p_conta IN NUMBER,p_somente_conta IN VARCHAR2,p_direcao IN VARCHAR2,c1 OUT SYS_REFCURSOR);
 /* Retorna transmissões e logs de uma mensagem. */
 PROCEDURE obter_logs(p_seq IN NUMBER,p_direcao IN VARCHAR2,c1 OUT SYS_REFCURSOR);
END;
/
CREATE OR REPLACE PACKAGE BODY interface_auditoria_mensagens_operadoras_pck AS
 PROCEDURE responder(p_recebida IN NUMBER,p_usuario IN VARCHAR2,p_estab IN NUMBER) IS BEGIN ptu_auditoria_cobranca_pck.criar_envio_resposta(p_recebida,p_usuario,p_estab); END;
 PROCEDURE enviar(p_seq IN NUMBER,p_usuario IN VARCHAR2,p_estab IN NUMBER,p_transmissao OUT NUMBER,p_status OUT VARCHAR2,p_resposta OUT CLOB) IS BEGIN interface_enviar_mensagem_auditoria(p_seq,p_usuario,p_estab,p_transmissao,p_status,p_resposta); END;
  PROCEDURE excluir(p_seq IN NUMBER) IS
  BEGIN
    DELETE FROM pls_auditoria_envio_log
     WHERE nr_seq_transm IN (SELECT nr_sequencia FROM pls_auditoria_envio_transm WHERE nr_seq_auditoria_envio=p_seq);
    DELETE FROM pls_auditoria_envio_transm WHERE nr_seq_auditoria_envio=p_seq;
    DELETE FROM pls_auditoria_envio WHERE nr_sequencia=p_seq;
    IF SQL%ROWCOUNT<>1 THEN RAISE_APPLICATION_ERROR(-20004,'Mensagem de envio não encontrada.'); END IF;
  END;
 PROCEDURE criar(p_payload IN CLOB,p_usuario IN VARCHAR2,p_estab IN NUMBER,p_seq OUT NUMBER) IS BEGIN
  SELECT pls_auditoria_envio_seq.NEXTVAL INTO p_seq FROM dual;
  INSERT INTO pls_auditoria_envio(nr_sequencia,cd_estabelecimento,dt_atualizacao,nm_usuario,dt_atualizacao_nrec,nm_usuario_nrec,nr_seq_conta,nr_guia_tiss_prestador,nr_guia_tiss_operadora,nr_doc_1,nr_doc_2,nr_lote_prestador,ie_tipo_auditor_origem,cd_auditor_origem,uf_conselho_auditor_origem,ie_tipo_auditor_destino,nm_auditor_destino,nr_seq_conselho_destino,uf_conselho_auditor_destino,ds_mensagem_auditoria,ie_status,dt_geracao)
  VALUES(p_seq,p_estab,SYSDATE,p_usuario,SYSDATE,p_usuario,JSON_VALUE(p_payload,'$.account_number' RETURNING NUMBER),JSON_VALUE(p_payload,'$.provider_guide'),JSON_VALUE(p_payload,'$.operator_guide'),JSON_VALUE(p_payload,'$.document_number_1'),JSON_VALUE(p_payload,'$.document_number_2'),JSON_VALUE(p_payload,'$.provider_batch'),JSON_VALUE(p_payload,'$.origin_auditor_type'),JSON_VALUE(p_payload,'$.origin_auditor_code'),JSON_VALUE(p_payload,'$.origin_council_uf'),JSON_VALUE(p_payload,'$.destination_auditor_type'),JSON_VALUE(p_payload,'$.destination_auditor'),JSON_VALUE(p_payload,'$.destination_council_number' RETURNING NUMBER),JSON_VALUE(p_payload,'$.destination_council_uf'),JSON_VALUE(p_payload,'$.message'),'P',SYSDATE);
 END;
 PROCEDURE alterar(p_seq IN NUMBER,p_payload IN CLOB,p_usuario IN VARCHAR2) IS BEGIN
  UPDATE pls_auditoria_envio SET nr_seq_conta=JSON_VALUE(p_payload,'$.account_number' RETURNING NUMBER),nr_guia_tiss_prestador=JSON_VALUE(p_payload,'$.provider_guide'),nr_guia_tiss_operadora=JSON_VALUE(p_payload,'$.operator_guide'),nr_doc_1=JSON_VALUE(p_payload,'$.document_number_1'),nr_doc_2=JSON_VALUE(p_payload,'$.document_number_2'),nr_lote_prestador=JSON_VALUE(p_payload,'$.provider_batch'),ie_tipo_auditor_origem=JSON_VALUE(p_payload,'$.origin_auditor_type'),cd_auditor_origem=JSON_VALUE(p_payload,'$.origin_auditor_code'),uf_conselho_auditor_origem=JSON_VALUE(p_payload,'$.origin_council_uf'),ie_tipo_auditor_destino=JSON_VALUE(p_payload,'$.destination_auditor_type'),nm_auditor_destino=JSON_VALUE(p_payload,'$.destination_auditor'),nr_seq_conselho_destino=JSON_VALUE(p_payload,'$.destination_council_number' RETURNING NUMBER),uf_conselho_auditor_destino=JSON_VALUE(p_payload,'$.destination_council_uf'),ds_mensagem_auditoria=JSON_VALUE(p_payload,'$.message'),nm_usuario=p_usuario,dt_atualizacao=SYSDATE WHERE nr_sequencia=p_seq AND ie_status<>'S'; IF SQL%ROWCOUNT<>1 THEN RAISE_APPLICATION_ERROR(-20005,'Mensagem não encontrada ou já enviada com sucesso.'); END IF;
 END;
 PROCEDURE obter(p_auditoria IN NUMBER,p_conta IN NUMBER,p_somente_conta IN VARCHAR2,p_direcao IN VARCHAR2,c1 OUT SYS_REFCURSOR) IS
 BEGIN
  IF p_direcao = 'sent' THEN
   OPEN c1 FOR SELECT a.nr_sequencia AS sequence,a.nr_seq_conta AS account_number,a.dt_geracao AS generated_at,a.dt_atualizacao AS updated_at,a.nr_guia_tiss_prestador AS provider_guide,a.nr_guia_tiss_operadora AS operator_guide,a.nr_doc_1 AS document_number_1,a.nr_doc_2 AS document_number_2,a.nr_lote_prestador AS provider_batch,a.ie_tipo_auditor_origem AS origin_auditor_type,a.cd_auditor_origem AS origin_auditor_code,SUBSTR(obter_nome_pf(a.cd_auditor_origem),1,255) AS origin_auditor,SUBSTR(obter_crm_medico(a.cd_auditor_origem),1,255) AS origin_council_number,a.uf_conselho_auditor_origem AS origin_council_uf,a.ie_tipo_auditor_destino AS destination_auditor_type,a.nm_auditor_destino AS destination_auditor,a.nr_seq_conselho_destino AS destination_council_number,a.uf_conselho_auditor_destino AS destination_council_uf,a.ds_mensagem_auditoria AS message,a.ds_anexo AS attachment,a.ie_status AS status FROM pls_auditoria_envio a WHERE ((p_somente_conta='S' AND a.nr_seq_conta=p_conta) OR (p_somente_conta='N' AND EXISTS (SELECT 1 FROM pls_conta conta WHERE conta.nr_sequencia=a.nr_seq_conta AND conta.nr_seq_analise=p_auditoria))) ORDER BY a.nr_sequencia;
  ELSIF p_direcao = 'received' THEN
   OPEN c1 FOR SELECT a.nr_sequencia AS sequence,a.nr_seq_conta AS account_number,a.dt_geracao AS generated_at,a.dt_atualizacao AS updated_at,a.nr_guia_tiss_prestador AS provider_guide,a.nr_guia_tiss_operadora AS operator_guide,a.nr_doc_1 AS document_number_1,a.nr_doc_2 AS document_number_2,a.nr_lote_prestador AS provider_batch,a.ie_tipo_auditor_origem AS origin_auditor_type,a.nm_auditor_origem AS origin_auditor,a.nr_seq_conselho_origem AS origin_council_number,a.uf_conselho_auditor_origem AS origin_council_uf,a.ie_tipo_auditor_destino AS destination_auditor_type,a.nm_auditor_destino AS destination_auditor,a.nr_seq_conselho_destino AS destination_council_number,a.uf_conselho_auditor_destino AS destination_council_uf,a.ds_mensagem_auditoria AS message,a.ds_anexo AS attachment,a.ie_status AS status FROM pls_auditoria_recebimento a WHERE ((p_somente_conta='S' AND a.nr_seq_conta=p_conta) OR (p_somente_conta='N' AND EXISTS (SELECT 1 FROM pls_conta conta WHERE conta.nr_sequencia=a.nr_seq_conta AND conta.nr_seq_analise=p_auditoria))) ORDER BY a.nr_sequencia;
  ELSE RAISE_APPLICATION_ERROR(-20006,'Direção de mensagem inválida.'); END IF;
 END;
 PROCEDURE obter_logs(p_seq IN NUMBER,p_direcao IN VARCHAR2,c1 OUT SYS_REFCURSOR) IS
 BEGIN
  IF p_direcao = 'sent' THEN
   OPEN c1 FOR SELECT t.nr_sequencia,t.ie_status,t.dt_atualizacao,t.nm_usuario,t.ds_mensagem,l.nr_sequencia,l.dt_atualizacao,l.ds_json FROM pls_auditoria_envio_transm t LEFT JOIN pls_auditoria_envio_log l ON l.nr_seq_transm=t.nr_sequencia WHERE t.nr_seq_auditoria_envio=p_seq ORDER BY t.nr_sequencia DESC,l.nr_sequencia DESC;
  ELSIF p_direcao = 'received' THEN
   OPEN c1 FOR SELECT t.nr_sequencia,t.ie_status,t.dt_atualizacao,t.nm_usuario,t.ds_mensagem,l.nr_sequencia,l.dt_atualizacao,l.ds_json FROM pls_auditoria_receb_transm t LEFT JOIN pls_auditoria_receb_log l ON l.nr_seq_transm=t.nr_sequencia WHERE t.nr_seq_auditoria_receb=p_seq ORDER BY t.nr_sequencia DESC,l.nr_sequencia DESC;
  ELSE RAISE_APPLICATION_ERROR(-20006,'Direção de mensagem inválida.'); END IF;
 END;
END;
/
