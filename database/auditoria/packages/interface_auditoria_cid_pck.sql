/* Mantém os CIDs exibidos na aba de dados da conta. */
/* Consulta CID do prestador, pesquisa o catálogo e mantém até três CIDs auditados por análise. */
CREATE OR REPLACE PACKAGE interface_auditoria_cid_pck AS
    /* Retorna o CID principal do prestador e o CID auditado principal da análise. */
    PROCEDURE OBTER_CONTA(p_analise IN NUMBER, p_transacao IN NUMBER, p_conta IN NUMBER, c1 OUT SYS_REFCURSOR);
    /* Lista os CIDs auditados da análise, identificados pela posição principal ou secundária. */
    PROCEDURE OBTER_AUDITADOS(p_analise IN NUMBER, c1 OUT SYS_REFCURSOR);
    /* Pesquisa códigos e descrições no catálogo ativo de CIDs. */
    PROCEDURE PESQUISAR(p_termo IN VARCHAR2, c1 OUT SYS_REFCURSOR);
    /* Grava o CID principal; mantém a assinatura antiga durante a migração do backend. */
    PROCEDURE SALVAR(p_analise IN NUMBER, p_cid IN VARCHAR2, p_usuario IN VARCHAR2, p_retorno OUT VARCHAR2);
    /* Grava ou substitui o CID na posição informada, de 1 a 3. */
    PROCEDURE SALVAR_POSICAO(p_analise IN NUMBER, p_ordem IN NUMBER, p_cid IN VARCHAR2, p_usuario IN VARCHAR2, p_retorno OUT VARCHAR2);
    /* Remove todos os CIDs auditados da análise; mantém compatibilidade temporária. */
    PROCEDURE EXCLUIR(p_analise IN NUMBER, p_retorno OUT VARCHAR2);
    /* Remove o CID indicado e compacta as posições restantes, preservando a ordem. */
    PROCEDURE EXCLUIR_POSICAO(p_analise IN NUMBER, p_ordem IN NUMBER, p_retorno OUT VARCHAR2);
END interface_auditoria_cid_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_cid_pck AS
    /* Busca o CID principal do prestador e o CID auditado da posição principal. */
    PROCEDURE OBTER_CONTA(p_analise IN NUMBER, p_transacao IN NUMBER, p_conta IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            SELECT NULL cd_cid,
                   cabecalho.ds_cid_principal,
                   (SELECT c.cd_cid
                      FROM interface_cid_auditor_conta_analise c
                     WHERE c.nr_seq_analise = p_analise
                       AND c.nr_ordem = 1) cd_cid_auditor,
                   (SELECT obter_desc_cid(c.cd_cid)
                      FROM interface_cid_auditor_conta_analise c
                     WHERE c.nr_seq_analise = p_analise
                       AND c.nr_ordem = 1) ds_cid_auditor
              FROM w_pls_analise_cabecalho cabecalho
             WHERE cabecalho.nr_seq_analise = p_analise
               AND cabecalho.nr_id_transacao = p_transacao
               AND cabecalho.nr_seq_conta = p_conta;
    END;

    /* Retorna código, descrição e posição de cada CID informado pelo auditor. */
    PROCEDURE OBTER_AUDITADOS(p_analise IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            SELECT c.nr_ordem, c.cd_cid, obter_desc_cid(c.cd_cid) ds_cid
              FROM interface_cid_auditor_conta_analise c
             WHERE c.nr_seq_analise = p_analise
             ORDER BY c.nr_ordem;
    END;

    /* Pesquisa códigos e descrições no catálogo ativo de CIDs. */
    PROCEDURE PESQUISAR(p_termo IN VARCHAR2, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            SELECT cd_doenca_cid, ds_doenca_cid FROM cid_doenca
             WHERE NVL(ie_situacao, 'A') = 'A'
               AND (UPPER(elimina_acentuacao(cd_doenca_cid)) LIKE '%' || UPPER(elimina_acentuacao(TRIM(p_termo))) || '%'
                 OR UPPER(elimina_acentuacao(ds_doenca_cid)) LIKE '%' || UPPER(elimina_acentuacao(TRIM(p_termo))) || '%')
             ORDER BY ds_doenca_cid FETCH FIRST 20 ROWS ONLY;
    END;

    /* Valida e persiste um CID auditado em uma das três posições da análise. */
    PROCEDURE GRAVAR_CID(p_analise IN NUMBER, p_ordem IN NUMBER, p_cid IN VARCHAR2, p_usuario IN VARCHAR2, p_retorno OUT VARCHAR2) IS
        v_cid VARCHAR2(50) := UPPER(TRIM(p_cid));
        v_duplicados NUMBER;
    BEGIN
        IF p_ordem IS NULL OR p_ordem NOT IN (1, 2, 3) THEN
            RAISE_APPLICATION_ERROR(-20001, 'A posição do CID deve ser 1, 2 ou 3.');
        END IF;

        IF v_cid IS NULL THEN
            RAISE_APPLICATION_ERROR(-20002, 'Informe um código CID.');
        END IF;

        SELECT COUNT(*)
          INTO v_duplicados
          FROM interface_cid_auditor_conta_analise c
         WHERE c.nr_seq_analise = p_analise
           AND c.cd_cid = v_cid
           AND c.nr_ordem <> p_ordem;

        IF v_duplicados > 0 THEN
            RAISE_APPLICATION_ERROR(-20003, 'Este CID já foi informado nesta análise.');
        END IF;

        MERGE INTO interface_cid_auditor_conta_analise destino
        USING (
            SELECT p_analise nr_seq_analise, p_ordem nr_ordem
              FROM dual
        ) origem
           ON (destino.nr_seq_analise = origem.nr_seq_analise
           AND destino.nr_ordem = origem.nr_ordem)
        WHEN MATCHED THEN
            UPDATE SET destino.cd_cid = v_cid,
                       destino.nm_usuario = p_usuario,
                       destino.nr_seq_conta = NULL,
                       destino.dt_atualizacao = SYSDATE
        WHEN NOT MATCHED THEN
            INSERT (nr_sequencia, nr_seq_conta, nr_seq_analise, nr_ordem, cd_cid, nm_usuario)
            VALUES (interface_cid_auditor_conta_analise_seq.NEXTVAL, NULL, p_analise, p_ordem, v_cid, p_usuario);

        p_retorno := v_cid;
    END;

    /* Direciona a assinatura anterior para a posição principal. */
    PROCEDURE SALVAR(p_analise IN NUMBER, p_cid IN VARCHAR2, p_usuario IN VARCHAR2, p_retorno OUT VARCHAR2) IS
    BEGIN
        GRAVAR_CID(p_analise, 1, p_cid, p_usuario, p_retorno);
    END;

    /* Grava ou substitui o CID auditado na posição solicitada. */
    PROCEDURE SALVAR_POSICAO(p_analise IN NUMBER, p_ordem IN NUMBER, p_cid IN VARCHAR2, p_usuario IN VARCHAR2, p_retorno OUT VARCHAR2) IS
    BEGIN
        GRAVAR_CID(p_analise, p_ordem, p_cid, p_usuario, p_retorno);
    END;

    /* Mantém a exclusão integral usada pelo serviço anterior. */
    PROCEDURE EXCLUIR(p_analise IN NUMBER, p_retorno OUT VARCHAR2) IS
    BEGIN
        DELETE FROM interface_cid_auditor_conta_analise WHERE nr_seq_analise=p_analise;
        p_retorno := 'OK';
    END;

    /* Exclui a posição solicitada e move os CIDs seguintes para a primeira vaga. */
    PROCEDURE EXCLUIR_POSICAO(p_analise IN NUMBER, p_ordem IN NUMBER, p_retorno OUT VARCHAR2) IS
        v_ordem PLS_INTEGER := 1;
        v_qt_secundarios PLS_INTEGER := 0;
    BEGIN
        IF p_ordem IS NULL OR p_ordem NOT IN (1, 2, 3) THEN
            RAISE_APPLICATION_ERROR(-20001, 'A posição do CID deve ser 1, 2 ou 3.');
        END IF;

        IF p_ordem = 1 THEN
            SELECT COUNT(*)
              INTO v_qt_secundarios
              FROM interface_cid_auditor_conta_analise
             WHERE nr_seq_analise = p_analise
               AND nr_ordem > 1;

            IF v_qt_secundarios > 0 THEN
                RAISE_APPLICATION_ERROR(-20002, 'Remova os CIDs secundários antes do CID principal.');
            END IF;
        END IF;

        DELETE FROM interface_cid_auditor_conta_analise
         WHERE nr_seq_analise = p_analise
           AND nr_ordem = p_ordem;

        FOR r IN (
            SELECT nr_sequencia, nr_ordem
              FROM interface_cid_auditor_conta_analise
             WHERE nr_seq_analise = p_analise
             ORDER BY nr_ordem
        ) LOOP
            IF r.nr_ordem <> v_ordem THEN
                UPDATE interface_cid_auditor_conta_analise
                   SET nr_ordem = v_ordem,
                       dt_atualizacao = SYSDATE
                 WHERE nr_sequencia = r.nr_sequencia;
            END IF;
            v_ordem := v_ordem + 1;
        END LOOP;

        p_retorno := 'OK';
    END;
END interface_auditoria_cid_pck;
/
