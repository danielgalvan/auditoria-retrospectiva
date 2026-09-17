/* Gerencia mensagens internas vinculadas à análise e à conta. */
/* Controla autoria, estado de rascunho/liberação e retorna somente mensagens permitidas ao usuário. */
CREATE OR REPLACE PACKAGE interface_auditoria_mensagens_internas_pck AS
 /* Cria uma mensagem interna em estado de rascunho. */
 PROCEDURE criar(p_analise IN NUMBER,p_conta IN NUMBER,p_mensagem IN VARCHAR2,p_usuario IN VARCHAR2,p_seq OUT NUMBER);
 /* Edita o rascunho pertencente ao usuário informado. */
 PROCEDURE alterar(p_analise IN NUMBER,p_seq IN NUMBER,p_mensagem IN VARCHAR2,p_usuario IN VARCHAR2);
 /* Libera uma mensagem interna para consulta dos demais usuários. */
 PROCEDURE liberar(p_analise IN NUMBER,p_seq IN NUMBER,p_usuario IN VARCHAR2);
 /* Exclui mensagem conforme autoria e contexto da análise. */
 PROCEDURE excluir(p_analise IN NUMBER,p_seq IN NUMBER,p_usuario IN VARCHAR2);
 /* Retorna mensagens visíveis da análise e conta selecionadas. */
 PROCEDURE obter(p_analise IN NUMBER,p_conta IN NUMBER,p_usuario IN VARCHAR2,p_cursor OUT SYS_REFCURSOR);
END;
/
CREATE OR REPLACE PACKAGE BODY interface_auditoria_mensagens_internas_pck AS
 PROCEDURE validar(p_linhas NUMBER,p_acao VARCHAR2) IS BEGIN IF p_linhas <> 1 THEN RAISE_APPLICATION_ERROR(-20002,'Somente o autor pode '||p_acao||' mensagens em rascunho.'); END IF; END;
 PROCEDURE criar(p_analise IN NUMBER,p_conta IN NUMBER,p_mensagem IN VARCHAR2,p_usuario IN VARCHAR2,p_seq OUT NUMBER) IS BEGIN INSERT INTO interface_mensagem_interna_aud(nr_sequencia,nr_seq_analise,nr_seq_conta,ds_mensagem,ie_liberada,nm_usuario,dt_atualizacao,nm_usuario_nrec,dt_atualizacao_nrec,ds_timezone) VALUES(interface_mensagem_interna_aud_seq.NEXTVAL,p_analise,p_conta,TRIM(p_mensagem),'N',p_usuario,SYSDATE,p_usuario,SYSDATE,'America/Sao_Paulo') RETURNING nr_sequencia INTO p_seq; END;
 PROCEDURE alterar(p_analise IN NUMBER,p_seq IN NUMBER,p_mensagem IN VARCHAR2,p_usuario IN VARCHAR2) IS BEGIN UPDATE interface_mensagem_interna_aud SET ds_mensagem=TRIM(p_mensagem),nm_usuario=p_usuario,dt_atualizacao=SYSDATE WHERE nr_sequencia=p_seq AND nr_seq_analise=p_analise AND nm_usuario_nrec=p_usuario AND ie_liberada='N'; validar(SQL%ROWCOUNT,'editar'); END;
 PROCEDURE liberar(p_analise IN NUMBER,p_seq IN NUMBER,p_usuario IN VARCHAR2) IS BEGIN UPDATE interface_mensagem_interna_aud SET ie_liberada='S',nm_usuario=p_usuario,dt_atualizacao=SYSDATE WHERE nr_sequencia=p_seq AND nr_seq_analise=p_analise AND nm_usuario_nrec=p_usuario AND ie_liberada='N'; validar(SQL%ROWCOUNT,'liberar'); END;
 PROCEDURE excluir(p_analise IN NUMBER,p_seq IN NUMBER,p_usuario IN VARCHAR2) IS BEGIN DELETE FROM interface_mensagem_interna_aud WHERE nr_sequencia=p_seq AND nr_seq_analise=p_analise AND nm_usuario_nrec=p_usuario; IF SQL%ROWCOUNT <> 1 THEN RAISE_APPLICATION_ERROR(-20003,'Somente o autor pode excluir a mensagem.'); END IF; END;
 PROCEDURE obter(p_analise IN NUMBER,p_conta IN NUMBER,p_usuario IN VARCHAR2,p_cursor OUT SYS_REFCURSOR) IS BEGIN OPEN p_cursor FOR SELECT nr_sequencia,nr_seq_conta,ds_mensagem,ie_liberada,SUBSTR(obter_nome_usuario(nm_usuario_nrec),1,80),nm_usuario_nrec,dt_atualizacao_nrec,dt_atualizacao FROM interface_mensagem_interna_aud WHERE nr_seq_analise=p_analise AND nr_seq_conta=p_conta AND (ie_liberada='S' OR nm_usuario_nrec=p_usuario) ORDER BY dt_atualizacao_nrec DESC,nr_sequencia DESC; END;
END;
/
