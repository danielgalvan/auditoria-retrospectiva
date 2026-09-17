/* Mantém observações da auditoria e observações A500 da conta selecionada. */
/* Aplica o escopo informado, registra autoria e valida a existência antes de alterar ou excluir. */
CREATE OR REPLACE PACKAGE interface_auditoria_observacoes_pck AS
 PROCEDURE criar_auditoria(p_analise IN NUMBER,p_texto IN VARCHAR2,p_usuario IN VARCHAR2,p_seq OUT NUMBER);
 PROCEDURE criar_conta(p_conta IN NUMBER,p_texto IN VARCHAR2,p_usuario IN VARCHAR2,p_seq OUT NUMBER);
 PROCEDURE alterar_auditoria(p_analise IN NUMBER,p_seq IN NUMBER,p_texto IN VARCHAR2,p_usuario IN VARCHAR2);
 PROCEDURE alterar_conta(p_conta IN NUMBER,p_seq IN NUMBER,p_texto IN VARCHAR2,p_usuario IN VARCHAR2);
 PROCEDURE excluir_auditoria(p_analise IN NUMBER,p_seq IN NUMBER);
 PROCEDURE excluir_conta(p_conta IN NUMBER,p_seq IN NUMBER);
 PROCEDURE obter(p_analise IN NUMBER,p_conta IN NUMBER,p_auditoria OUT SYS_REFCURSOR,p_conta_cursor OUT SYS_REFCURSOR);
END;
/
CREATE OR REPLACE PACKAGE BODY interface_auditoria_observacoes_pck AS
 PROCEDURE validar(p_linhas NUMBER) IS BEGIN IF p_linhas <> 1 THEN RAISE_APPLICATION_ERROR(-20001,'Observação não encontrada no contexto informado.'); END IF; END;
 PROCEDURE criar_auditoria(p_analise IN NUMBER,p_texto IN VARCHAR2,p_usuario IN VARCHAR2,p_seq OUT NUMBER) IS BEGIN INSERT INTO pls_analise_observacao(nr_sequencia,nr_seq_analise,ds_observacao,dt_registro,dt_atualizacao,nm_usuario,dt_atualizacao_nrec,nm_usuario_nrec,ds_timezone) VALUES(pls_analise_observacao_seq.NEXTVAL,p_analise,TRIM(p_texto),SYSDATE,SYSDATE,p_usuario,SYSDATE,p_usuario,'America/Sao_Paulo') RETURNING nr_sequencia INTO p_seq; END;
 PROCEDURE criar_conta(p_conta IN NUMBER,p_texto IN VARCHAR2,p_usuario IN VARCHAR2,p_seq OUT NUMBER) IS BEGIN INSERT INTO pls_conta_observacao_a500(nr_sequencia,ds_observacao,dt_atualizacao,nm_usuario,dt_atualizacao_nrec,nm_usuario_nrec,nr_seq_conta,ds_timezone) VALUES(pls_conta_observacao_a500_seq.NEXTVAL,TRIM(p_texto),SYSDATE,p_usuario,SYSDATE,p_usuario,p_conta,'America/Sao_Paulo') RETURNING nr_sequencia INTO p_seq; END;
 PROCEDURE alterar_auditoria(p_analise IN NUMBER,p_seq IN NUMBER,p_texto IN VARCHAR2,p_usuario IN VARCHAR2) IS BEGIN UPDATE pls_analise_observacao SET ds_observacao=TRIM(p_texto),nm_usuario=p_usuario,dt_atualizacao=SYSDATE WHERE nr_sequencia=p_seq AND nr_seq_analise=p_analise; validar(SQL%ROWCOUNT); END;
 PROCEDURE alterar_conta(p_conta IN NUMBER,p_seq IN NUMBER,p_texto IN VARCHAR2,p_usuario IN VARCHAR2) IS BEGIN UPDATE pls_conta_observacao_a500 SET ds_observacao=TRIM(p_texto),nm_usuario=p_usuario,dt_atualizacao=SYSDATE WHERE nr_sequencia=p_seq AND nr_seq_conta=p_conta; validar(SQL%ROWCOUNT); END;
 PROCEDURE excluir_auditoria(p_analise IN NUMBER,p_seq IN NUMBER) IS BEGIN DELETE FROM pls_analise_observacao WHERE nr_sequencia=p_seq AND nr_seq_analise=p_analise; validar(SQL%ROWCOUNT); END;
 PROCEDURE excluir_conta(p_conta IN NUMBER,p_seq IN NUMBER) IS BEGIN DELETE FROM pls_conta_observacao_a500 WHERE nr_sequencia=p_seq AND nr_seq_conta=p_conta; validar(SQL%ROWCOUNT); END;
 PROCEDURE obter(p_analise IN NUMBER,p_conta IN NUMBER,p_auditoria OUT SYS_REFCURSOR,p_conta_cursor OUT SYS_REFCURSOR) IS BEGIN
  OPEN p_auditoria FOR SELECT nm_usuario,dt_registro,ds_observacao,SUBSTR(ds_observacao,1,255),nr_sequencia,dt_atualizacao,dt_atualizacao_nrec,nm_usuario_nrec,nr_seq_analise,ds_timezone,SUBSTR(obter_nome_usuario(nm_usuario),1,255) FROM pls_analise_observacao WHERE nr_seq_analise=p_analise ORDER BY dt_registro DESC,nr_sequencia DESC;
  OPEN p_conta_cursor FOR SELECT ds_observacao,SUBSTR(ds_observacao,1,255),nr_seq_conta_mat,nr_sequencia,dt_atualizacao,nm_usuario,dt_atualizacao_nrec,nm_usuario_nrec,nr_seq_conta,nr_seq_conta_proc,ds_timezone,SUBSTR(obter_nome_usuario(nm_usuario),1,255) FROM pls_conta_observacao_a500 WHERE nr_seq_conta=p_conta ORDER BY dt_atualizacao DESC,nr_sequencia DESC;
 END;
END;
/
