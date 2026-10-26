/* Consultas de protocolos e guias anteriores. */
CREATE OR REPLACE PACKAGE interface_auditoria_protocolos_pck AS
    PROCEDURE obter_detalhe_protocolo (nr_seq_protocolo_p IN NUMBER, c1 OUT SYS_REFCURSOR);

    PROCEDURE obter_protocolos_analise (analise_p IN NUMBER, c1 OUT SYS_REFCURSOR);

    PROCEDURE obter_protocolo_conta (auditoria_p IN NUMBER, conta_p IN NUMBER, protocolo_p OUT NUMBER);

    PROCEDURE obter_guias_anteriores (analise_p IN NUMBER, segurado_p IN NUMBER, c1 OUT SYS_REFCURSOR);
END interface_auditoria_protocolos_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_protocolos_pck AS

    PROCEDURE obter_detalhe_protocolo (nr_seq_protocolo_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            SELECT protocolo.*
              FROM interface_auditoria_protocolo_v protocolo
             WHERE protocolo.nr_sequencia = nr_seq_protocolo_p;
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
            SELECT protocolo.*,
                   protocolos.quantidade_contas
              FROM protocolos
              JOIN interface_auditoria_protocolo_v protocolo
                ON protocolo.nr_sequencia = protocolos.nr_seq_protocolo
             ORDER BY protocolo.nr_sequencia;
    END;

    PROCEDURE obter_protocolo_conta (auditoria_p IN NUMBER, conta_p IN NUMBER, protocolo_p OUT NUMBER) IS
    BEGIN
      BEGIN SELECT nr_seq_protocolo INTO protocolo_p FROM pls_conta WHERE nr_sequencia=conta_p AND nr_seq_analise=auditoria_p; EXCEPTION WHEN NO_DATA_FOUND THEN protocolo_p:=NULL; END;
    END;

    PROCEDURE obter_guias_anteriores (analise_p IN NUMBER, segurado_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
      OPEN c1 FOR
      WITH guias AS (SELECT a.nr_sequencia nr_seq_conta,SUBSTR(pls_obter_dados_prestador(a.nr_seq_prestador_exec,'N'),1,255) nm_prestador_exec,TRUNC(a.dt_atendimento_referencia) dt_atendimento_referencia,(SELECT SUBSTR(x.ds_valor_dominio,1,255) FROM valor_dominio_v x WHERE x.cd_dominio=1746 AND x.vl_dominio=a.ie_tipo_guia) ie_tipo_conta,a.cd_guia,SUBSTR(obter_valor_dominio(3783,analise.ie_status),1,255) situacao FROM pls_conta a JOIN pls_protocolo_conta b ON a.nr_seq_protocolo=b.nr_sequencia LEFT JOIN pls_analise_conta analise ON analise.nr_sequencia=a.nr_seq_analise WHERE a.nr_seq_segurado=segurado_p AND (a.nr_seq_analise<>analise_p OR a.nr_seq_analise IS NULL)), totais AS (SELECT item.nr_seq_conta,COUNT(*) qtd_itens,SUM(item.vl_original) vl_original,SUM(item.vl_vigente) vl_vigente FROM (SELECT proc.nr_seq_conta,proc.vl_procedimento_imp vl_original,proc.vl_liberado vl_vigente FROM pls_conta_proc proc JOIN guias guia ON guia.nr_seq_conta=proc.nr_seq_conta UNION ALL SELECT mat.nr_seq_conta,mat.vl_material_imp,mat.vl_liberado FROM pls_conta_mat mat JOIN guias guia ON guia.nr_seq_conta=mat.nr_seq_conta) item GROUP BY item.nr_seq_conta)
      SELECT guia.nr_seq_conta,guia.nm_prestador_exec,guia.dt_atendimento_referencia,guia.ie_tipo_conta,guia.cd_guia,guia.situacao,NVL(total.vl_original,0),NVL(total.vl_vigente,0),NVL(total.vl_original,0)-NVL(total.vl_vigente,0),NVL(total.qtd_itens,0) FROM guias guia LEFT JOIN totais total ON total.nr_seq_conta=guia.nr_seq_conta ORDER BY guia.nr_seq_conta;
    END;

END interface_auditoria_protocolos_pck;
/
