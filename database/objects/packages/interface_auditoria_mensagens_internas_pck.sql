/* Gerencia mensagens internas vinculadas somente à análise. */
/* Controla autoria e os estados de rascunho, liberada, cancelada e substituída. */
CREATE OR REPLACE PACKAGE interface_auditoria_mensagens_internas_pck AS
 /* Cria uma mensagem interna em estado de rascunho. */
 PROCEDURE criar(p_analise IN NUMBER,p_mensagem IN VARCHAR2,p_usuario IN VARCHAR2,p_seq OUT NUMBER);
 /* Edita o rascunho pertencente ao usuário informado. */
 PROCEDURE alterar(p_analise IN NUMBER,p_seq IN NUMBER,p_mensagem IN VARCHAR2,p_usuario IN VARCHAR2);
 /* Libera uma mensagem interna para consulta dos demais usuários. */
 PROCEDURE liberar(p_analise IN NUMBER,p_seq IN NUMBER,p_usuario IN VARCHAR2);
 /* Cancela mensagem liberada pelo próprio autor. */
 PROCEDURE cancelar(p_analise IN NUMBER,p_seq IN NUMBER,p_usuario IN VARCHAR2);
 /* Marca a mensagem liberada como substituída e cria uma nova em rascunho. */
 PROCEDURE substituir(p_analise IN NUMBER,p_seq IN NUMBER,p_mensagem IN VARCHAR2,p_usuario IN VARCHAR2,p_nova_seq OUT NUMBER);
 /* Exclui somente rascunho do próprio autor. */
 PROCEDURE excluir(p_analise IN NUMBER,p_seq IN NUMBER,p_usuario IN VARCHAR2);
 /* Retorna mensagens visíveis da análise selecionada. */
 PROCEDURE obter(p_analise IN NUMBER,p_usuario IN VARCHAR2,p_cursor OUT SYS_REFCURSOR);
END;
/
CREATE OR REPLACE PACKAGE BODY interface_auditoria_mensagens_internas_pck AS
 PROCEDURE validar(p_linhas NUMBER,p_acao VARCHAR2) IS BEGIN IF p_linhas <> 1 THEN RAISE_APPLICATION_ERROR(-20002,'Somente o autor pode '||p_acao||' mensagens em rascunho.'); END IF; END;
 PROCEDURE criar(p_analise IN NUMBER,p_mensagem IN VARCHAR2,p_usuario IN VARCHAR2,p_seq OUT NUMBER) IS BEGIN INSERT INTO interface_mensagem_interna_aud(nr_sequencia,nr_seq_analise,ds_mensagem,ie_liberada,nm_usuario,dt_atualizacao,nm_usuario_nrec,dt_atualizacao_nrec,ds_timezone) VALUES(interface_mensagem_interna_aud_seq.NEXTVAL,p_analise,TRIM(p_mensagem),'N',p_usuario,SYSDATE,p_usuario,SYSDATE,'America/Sao_Paulo') RETURNING nr_sequencia INTO p_seq; END;
 PROCEDURE alterar(p_analise IN NUMBER,p_seq IN NUMBER,p_mensagem IN VARCHAR2,p_usuario IN VARCHAR2) IS BEGIN UPDATE interface_mensagem_interna_aud SET ds_mensagem=TRIM(p_mensagem),nm_usuario=p_usuario,dt_atualizacao=SYSDATE WHERE nr_sequencia=p_seq AND nr_seq_analise=p_analise AND nm_usuario_nrec=p_usuario AND ie_liberada='N'; validar(SQL%ROWCOUNT,'editar'); END;
 PROCEDURE liberar(p_analise IN NUMBER,p_seq IN NUMBER,p_usuario IN VARCHAR2) IS BEGIN UPDATE interface_mensagem_interna_aud SET ie_liberada='S',nm_usuario=p_usuario,dt_atualizacao=SYSDATE WHERE nr_sequencia=p_seq AND nr_seq_analise=p_analise AND nm_usuario_nrec=p_usuario AND ie_liberada='N'; validar(SQL%ROWCOUNT,'liberar'); END;
 PROCEDURE cancelar(p_analise IN NUMBER,p_seq IN NUMBER,p_usuario IN VARCHAR2) IS BEGIN UPDATE interface_mensagem_interna_aud SET ie_liberada='C',nm_usuario=p_usuario,dt_atualizacao=SYSDATE WHERE nr_sequencia=p_seq AND nr_seq_analise=p_analise AND nm_usuario_nrec=p_usuario AND ie_liberada='S'; IF SQL%ROWCOUNT <> 1 THEN RAISE_APPLICATION_ERROR(-20004,'Somente o autor pode cancelar mensagens liberadas.'); END IF; END;
 PROCEDURE substituir(p_analise IN NUMBER,p_seq IN NUMBER,p_mensagem IN VARCHAR2,p_usuario IN VARCHAR2,p_nova_seq OUT NUMBER) IS
 BEGIN
  SAVEPOINT sp_mensagem_interna_substituir;
  UPDATE interface_mensagem_interna_aud
     SET ie_liberada='T',nm_usuario=p_usuario,dt_atualizacao=SYSDATE
   WHERE nr_sequencia=p_seq AND nr_seq_analise=p_analise
     AND nm_usuario_nrec=p_usuario AND ie_liberada='S';
  IF SQL%ROWCOUNT <> 1 THEN
   RAISE_APPLICATION_ERROR(-20005,'Somente o autor pode substituir mensagens liberadas.');
  END IF;
  INSERT INTO interface_mensagem_interna_aud(nr_sequencia,nr_seq_analise,ds_mensagem,ie_liberada,nm_usuario,dt_atualizacao,nm_usuario_nrec,dt_atualizacao_nrec,ds_timezone)
  VALUES(interface_mensagem_interna_aud_seq.NEXTVAL,p_analise,TRIM(p_mensagem),'N',p_usuario,SYSDATE,p_usuario,SYSDATE,'America/Sao_Paulo')
  RETURNING nr_sequencia INTO p_nova_seq;
  UPDATE interface_mensagem_interna_aud
     SET nr_seq_mensagem_substituta=p_nova_seq
   WHERE nr_sequencia=p_seq AND nr_seq_analise=p_analise;
 EXCEPTION
  WHEN OTHERS THEN
   ROLLBACK TO sp_mensagem_interna_substituir;
   RAISE;
 END;
 PROCEDURE excluir(p_analise IN NUMBER,p_seq IN NUMBER,p_usuario IN VARCHAR2) IS
  v_sequencia NUMBER;
 BEGIN
  SAVEPOINT sp_mensagem_interna_excluir;
  SELECT nr_sequencia INTO v_sequencia
    FROM interface_mensagem_interna_aud
   WHERE nr_sequencia=p_seq AND nr_seq_analise=p_analise
     AND nm_usuario_nrec=p_usuario AND ie_liberada='N'
   FOR UPDATE;
  UPDATE interface_mensagem_interna_aud
     SET ie_liberada='S',nr_seq_mensagem_substituta=NULL,
         nm_usuario=p_usuario,dt_atualizacao=SYSDATE
   WHERE nr_seq_analise=p_analise AND nr_seq_mensagem_substituta=p_seq
     AND nm_usuario_nrec=p_usuario AND ie_liberada='T';
  DELETE FROM interface_mensagem_interna_aud
   WHERE nr_sequencia=v_sequencia;
  IF SQL%ROWCOUNT <> 1 THEN
   RAISE_APPLICATION_ERROR(-20003,'Somente o autor pode excluir mensagens em rascunho.');
  END IF;
 EXCEPTION
  WHEN NO_DATA_FOUND THEN
   ROLLBACK TO sp_mensagem_interna_excluir;
   RAISE_APPLICATION_ERROR(-20003,'Somente o autor pode excluir mensagens em rascunho.');
  WHEN OTHERS THEN
   ROLLBACK TO sp_mensagem_interna_excluir;
   RAISE;
 END;
 PROCEDURE obter(p_analise IN NUMBER,p_usuario IN VARCHAR2,p_cursor OUT SYS_REFCURSOR) IS BEGIN OPEN p_cursor FOR SELECT nr_sequencia,nr_seq_mensagem_substituta,ds_mensagem,ie_liberada,SUBSTR(obter_nome_usuario(nm_usuario_nrec),1,80),nm_usuario_nrec,dt_atualizacao_nrec,dt_atualizacao FROM interface_mensagem_interna_aud WHERE nr_seq_analise=p_analise AND (ie_liberada='S' OR nm_usuario_nrec=p_usuario) ORDER BY dt_atualizacao_nrec DESC,nr_sequencia DESC; END;
END;
/
