/* Consulta autorizações vinculadas às guias de uma análise. */
CREATE OR REPLACE PACKAGE interface_auditoria_autorizacoes_pck AS
    /* Carrega as autorizações vinculadas a uma guia e suas guias filhas. */
    PROCEDURE OBTER(p_nr_seq_guia IN NUMBER, c1 OUT SYS_REFCURSOR);
    /* Resolve a guia principal associada à conta da auditoria. */
    PROCEDURE OBTER_GUIA_CONTA(p_auditoria IN NUMBER, p_conta IN NUMBER, p_nr_seq_guia OUT NUMBER);
    /* Carrega as autorizações vinculadas a todas as guias da análise. */
    PROCEDURE OBTER_ANALISE(p_auditoria IN NUMBER, c1 OUT SYS_REFCURSOR);
END interface_auditoria_autorizacoes_pck;
/
CREATE OR REPLACE PACKAGE BODY interface_auditoria_autorizacoes_pck AS
    PROCEDURE OBTER(p_nr_seq_guia IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
        SELECT DECODE(b.ds_biometria, NULL, obter_desc_expressao(943200, NULL), 'Sim'), a.nr_sequencia,
               b.nr_seq_requisicao, a.dt_solicitacao, a.dt_autorizacao,
               (SELECT MAX(x.nr_liminar) FROM pls_req_liminar_judicial x WHERE x.nr_seq_requisicao=b.nr_seq_requisicao),
               DECODE(SUBSTR(pls_obter_se_lote_anexo_guia(a.nr_sequencia),1,1),'S','Sim',obter_desc_expressao(943200,NULL)),
               a.dt_validade_senha
          FROM pls_guia_plano a LEFT JOIN pls_execucao_requisicao b ON b.nr_seq_guia=a.nr_sequencia
         WHERE (a.nr_sequencia=p_nr_seq_guia OR a.nr_seq_guia_principal=p_nr_seq_guia)
           AND a.ie_status <> '3'
         ORDER BY 1;
    END;

    PROCEDURE OBTER_GUIA_CONTA(p_auditoria IN NUMBER, p_conta IN NUMBER, p_nr_seq_guia OUT NUMBER) IS
    BEGIN
        SELECT nr_seq_guia INTO p_nr_seq_guia
          FROM pls_conta
         WHERE nr_sequencia=p_conta
           AND nr_seq_analise=p_auditoria;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN p_nr_seq_guia := NULL;
    END;

    PROCEDURE OBTER_ANALISE(p_auditoria IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
        SELECT DECODE(b.ds_biometria, NULL, obter_desc_expressao(943200, NULL), 'Sim'), a.nr_sequencia,
               b.nr_seq_requisicao, a.dt_solicitacao, a.dt_autorizacao,
               (SELECT MAX(x.nr_liminar) FROM pls_req_liminar_judicial x WHERE x.nr_seq_requisicao=b.nr_seq_requisicao),
               DECODE(SUBSTR(pls_obter_se_lote_anexo_guia(a.nr_sequencia),1,1),'S','Sim',obter_desc_expressao(943200,NULL)),
               a.dt_validade_senha
          FROM pls_guia_plano a LEFT JOIN pls_execucao_requisicao b ON b.nr_seq_guia=a.nr_sequencia
         WHERE EXISTS (
                 SELECT 1
                   FROM pls_conta conta
                  WHERE conta.nr_seq_analise=p_auditoria
                    AND conta.nr_seq_guia IS NOT NULL
                    AND (
                         a.nr_sequencia=conta.nr_seq_guia
                         OR a.nr_seq_guia_principal=conta.nr_seq_guia
                    )
               )
           AND a.ie_status <> '3'
         ORDER BY a.nr_sequencia;
    END;
END interface_auditoria_autorizacoes_pck;
/
