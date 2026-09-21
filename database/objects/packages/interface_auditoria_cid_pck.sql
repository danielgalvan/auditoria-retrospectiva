/* Mantém os CIDs exibidos na aba de dados da conta. */
/* Consulta o CID principal, pesquisa o catálogo e grava o CID auditado no escopo da análise. */
CREATE OR REPLACE PACKAGE interface_auditoria_cid_pck AS
    /* Retorna o CID principal da conta e o CID auditado vinculado à análise. */
    PROCEDURE OBTER_CONTA(p_analise IN NUMBER, p_transacao IN NUMBER, p_conta IN NUMBER, c1 OUT SYS_REFCURSOR);
    /* Pesquisa códigos e descrições no catálogo ativo de CIDs. */
    PROCEDURE PESQUISAR(p_termo IN VARCHAR2, c1 OUT SYS_REFCURSOR);
    /* Insere o CID auditado associado somente à análise. */
    PROCEDURE SALVAR(p_analise IN NUMBER, p_cid IN VARCHAR2, p_usuario IN VARCHAR2, p_retorno OUT VARCHAR2);
    /* Remove todos os CIDs auditados associados à análise. */
    PROCEDURE EXCLUIR(p_analise IN NUMBER, p_retorno OUT VARCHAR2);
END interface_auditoria_cid_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_cid_pck AS
    /* Busca o CID principal exibido no cabeçalho da análise materializada. */
    PROCEDURE OBTER_CONTA(p_analise IN NUMBER, p_transacao IN NUMBER, p_conta IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            SELECT NULL cd_cid, cabecalho.ds_cid_principal,
                   (SELECT LISTAGG(c.cd_cid || ' – ' || obter_desc_cid(c.cd_cid), '; ') WITHIN GROUP (ORDER BY c.cd_cid)
                      FROM interface_cid_auditor_conta_analise c
                     WHERE c.nr_seq_analise = p_analise), NULL
              FROM w_pls_analise_cabecalho cabecalho
             WHERE cabecalho.nr_seq_analise = p_analise
               AND cabecalho.nr_id_transacao = p_transacao
               AND cabecalho.nr_seq_conta = p_conta;
    END;

    PROCEDURE PESQUISAR(p_termo IN VARCHAR2, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            SELECT cd_doenca_cid, ds_doenca_cid FROM cid_doenca
             WHERE NVL(ie_situacao, 'A') = 'A'
               AND (UPPER(elimina_acentuacao(cd_doenca_cid)) LIKE '%' || UPPER(elimina_acentuacao(TRIM(p_termo))) || '%'
                 OR UPPER(elimina_acentuacao(ds_doenca_cid)) LIKE '%' || UPPER(elimina_acentuacao(TRIM(p_termo))) || '%')
             ORDER BY ds_doenca_cid FETCH FIRST 20 ROWS ONLY;
    END;

    PROCEDURE SALVAR(p_analise IN NUMBER, p_cid IN VARCHAR2, p_usuario IN VARCHAR2, p_retorno OUT VARCHAR2) IS
    BEGIN
        INSERT INTO interface_cid_auditor_conta_analise (nr_sequencia,nr_seq_analise,cd_cid,nm_usuario)
        VALUES (interface_cid_auditor_conta_analise_seq.NEXTVAL,p_analise,TRIM(p_cid),p_usuario);
        p_retorno := TRIM(p_cid);
    END;

    PROCEDURE EXCLUIR(p_analise IN NUMBER, p_retorno OUT VARCHAR2) IS
    BEGIN
        DELETE FROM interface_cid_auditor_conta_analise WHERE nr_seq_analise=p_analise;
        p_retorno := 'OK';
    END;
END interface_auditoria_cid_pck;
/
