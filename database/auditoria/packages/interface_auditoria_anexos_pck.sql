/* Consultas de metadados dos anexos vinculados à análise e às suas contas. */
CREATE OR REPLACE PACKAGE interface_auditoria_anexos_pck AS
    PROCEDURE obter_anexos_analise (analise_p IN NUMBER, nr_seq_anexo_p IN NUMBER, c1 OUT SYS_REFCURSOR);

    PROCEDURE obter_anexos_contas_analise (analise_p IN NUMBER, nr_seq_anexo_p IN NUMBER, c1 OUT SYS_REFCURSOR);
END interface_auditoria_anexos_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_anexos_pck AS
    PROCEDURE obter_anexos_analise (analise_p IN NUMBER, nr_seq_anexo_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            SELECT anexo.nr_sequencia,
                   anexo.dt_anexo,
                   anexo.ds_arquivo
              FROM pls_analise_conta_anexo anexo
             WHERE anexo.nr_seq_analise = analise_p
               AND (nr_seq_anexo_p IS NULL OR anexo.nr_sequencia = nr_seq_anexo_p)
             ORDER BY anexo.dt_anexo DESC NULLS LAST, anexo.nr_sequencia DESC;
    END;

    PROCEDURE obter_anexos_contas_analise (analise_p IN NUMBER, nr_seq_anexo_p IN NUMBER, c1 OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN c1 FOR
            SELECT anexo.nr_seq_conta,
                   anexo.ds_anexo,
                   anexo.nr_sequencia,
                   anexo.dt_anexo
              FROM pls_conta_anexo anexo
              JOIN pls_conta conta
                ON conta.nr_sequencia = anexo.nr_seq_conta
             WHERE conta.nr_seq_analise = analise_p
               AND (nr_seq_anexo_p IS NULL OR anexo.nr_sequencia = nr_seq_anexo_p)
             ORDER BY anexo.nr_seq_conta,
                      anexo.dt_anexo DESC NULLS LAST,
                      anexo.nr_sequencia DESC;
    END obter_anexos_contas_analise;
END interface_auditoria_anexos_pck;
/
