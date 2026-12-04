/* Consultas de domínio da ficha e do histórico da Segunda Consulta. */
CREATE OR REPLACE PACKAGE interface_aud_seg_cons_hist_pck AS
    PROCEDURE obter_historico(
        p_nr_id_transacao IN NUMBER,
        p_dt_atendimento_de IN DATE,
        p_dt_atendimento_ate IN DATE,
        p_analises IN CLOB,
        p_cursor OUT SYS_REFCURSOR
    );
    PROCEDURE obter_detalhes_contas(p_contas IN CLOB, p_cursor OUT SYS_REFCURSOR);
    PROCEDURE obter_itens_contas(p_contas IN CLOB, p_cursor OUT SYS_REFCURSOR);
    PROCEDURE obter_autorizacoes_contas(p_contas IN CLOB, p_cursor OUT SYS_REFCURSOR);
    PROCEDURE obter_ocorrencias_contas(p_contas IN CLOB, p_cursor OUT SYS_REFCURSOR);
    PROCEDURE obter_guias_atuais(
        p_nr_id_transacao IN NUMBER,
        p_dt_atendimento_de IN DATE,
        p_dt_atendimento_ate IN DATE,
        p_analises IN CLOB,
        p_cursor OUT SYS_REFCURSOR
    );
    PROCEDURE obter_detalhes_em_lote(
        p_contas_anteriores IN CLOB,
        p_contas_atuais IN CLOB,
        p_nr_id_transacao IN NUMBER,
        p_dt_atendimento_de IN DATE,
        p_dt_atendimento_ate IN DATE,
        p_analises IN CLOB,
        p_detalhes OUT SYS_REFCURSOR,
        p_itens OUT SYS_REFCURSOR,
        p_autorizacoes OUT SYS_REFCURSOR,
        p_ocorrencias OUT SYS_REFCURSOR,
        p_guias_atuais OUT SYS_REFCURSOR
    );
END interface_aud_seg_cons_hist_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_aud_seg_cons_hist_pck AS
    PROCEDURE obter_historico(
        p_nr_id_transacao IN NUMBER,
        p_dt_atendimento_de IN DATE,
        p_dt_atendimento_ate IN DATE,
        p_analises IN CLOB,
        p_cursor OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT atual.nr_sequencia,
                   conta_atual.nr_sequencia,
                   conta_atual.cd_guia,
                   conta_atual.dt_atendimento,
                   anterior.nr_sequencia,
                   anterior.cd_guia,
                   anterior.nr_seq_guia,
                   anterior.dt_atendimento,
                   anterior.nr_seq_analise,
                   conta_atual.nr_seq_guia,
                   conta_atual.nr_seq_prestador,
                   conta_atual.nr_seq_segurado,
                   TRUNC(conta_atual.dt_atendimento) - TRUNC(anterior.dt_atendimento)
              FROM (SELECT DISTINCT nr_sequencia
                      FROM pls_analise_conta_temp
                     WHERE nr_id_transacao = p_nr_id_transacao
                       AND nr_sequencia IN (
                           SELECT nr FROM JSON_TABLE(p_analises, '$[*]' COLUMNS (nr NUMBER PATH '$'))
                       )) atual
              JOIN pls_conta conta_atual
                ON conta_atual.nr_seq_analise = atual.nr_sequencia
               AND (p_dt_atendimento_de IS NULL OR conta_atual.dt_atendimento >= p_dt_atendimento_de)
               AND (p_dt_atendimento_ate IS NULL OR conta_atual.dt_atendimento < p_dt_atendimento_ate + 1)
              LEFT JOIN pls_conta anterior
                ON anterior.nr_seq_prestador = conta_atual.nr_seq_prestador
               AND anterior.nr_seq_segurado = conta_atual.nr_seq_segurado
               AND anterior.dt_atendimento < conta_atual.dt_atendimento
               AND (anterior.nr_seq_analise IS NULL
                    OR anterior.nr_seq_analise <> atual.nr_sequencia)
             ORDER BY atual.nr_sequencia,
                      conta_atual.dt_atendimento DESC NULLS LAST,
                      conta_atual.nr_sequencia,
                      anterior.dt_atendimento DESC,
                      anterior.nr_sequencia DESC;
    END obter_historico;

    PROCEDURE obter_detalhes_contas(p_contas IN CLOB, p_cursor OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT conta.nr_sequencia,
                   CASE WHEN conta.nr_seq_prestador_exec IS NOT NULL THEN
                       SUBSTR(pls_obter_dados_prestador(conta.nr_seq_prestador_exec, 'N'), 1, 255)
                       ELSE SUBSTR(COALESCE(conta.nm_prestador_exec_imp, conta.nm_medico_executor_imp), 1, 255)
                   END executor_name,
                   TO_CHAR(conta.cd_doenca_dig) cid_code,
                   CASE WHEN conta.cd_doenca_dig IS NOT NULL THEN
                       SUBSTR(obter_desc_cid(conta.cd_doenca_dig), 1, 255)
                   END cid_description,
                   conta.vl_total,
                   conta.vl_glosa,
                   CASE WHEN conta.nr_seq_segurado IS NOT NULL THEN
                       SUBSTR(pls_obter_dados_segurado(conta.nr_seq_segurado, 'N'), 1, 255)
                   END beneficiary_name,
                   conta.cd_guia,
                   conta.cd_guia_prestador,
                   conta.nr_guia_tiss_prestador,
                   conta.nr_guia_tiss_operadora,
                   conta.nr_seq_protocolo
              FROM pls_conta conta
             WHERE conta.nr_sequencia IN (
                   SELECT nr FROM JSON_TABLE(p_contas, '$[*]' COLUMNS (nr NUMBER PATH '$'))
             );
    END obter_detalhes_contas;

    PROCEDURE obter_itens_contas(p_contas IN CLOB, p_cursor OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT proc.nr_seq_conta,
                   COALESCE(TO_CHAR(proc.cd_procedimento_imp), TO_CHAR(proc.cd_procedimento)),
                   SUBSTR(COALESCE(proc.ds_procedimento_imp, procedimento.ds_procedimento), 1, 255),
                   COALESCE(proc.vl_total_procedimento, proc.vl_procedimento_imp, proc.vl_procedimento),
                   proc.vl_liberado,
                   proc.vl_glosa,
                   proc.ie_status_pagamento
              FROM pls_conta_proc proc
              LEFT JOIN procedimento
                ON procedimento.cd_procedimento = proc.cd_procedimento
               AND procedimento.ie_origem_proced = proc.ie_origem_proced
             WHERE proc.nr_seq_conta IN (
                   SELECT nr FROM JSON_TABLE(p_contas, '$[*]' COLUMNS (nr NUMBER PATH '$'))
             )
             ORDER BY proc.nr_seq_conta, proc.nr_sequencia;
    END obter_itens_contas;

    PROCEDURE obter_autorizacoes_contas(p_contas IN CLOB, p_cursor OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT DISTINCT conta.nr_sequencia,
                            requisicao.cd_senha,
                            execucao.nr_seq_requisicao
              FROM pls_conta conta
              LEFT JOIN pls_guia_plano guia
                ON guia.nr_sequencia = conta.nr_seq_guia
              LEFT JOIN pls_execucao_requisicao execucao
                ON execucao.nr_seq_guia = guia.nr_sequencia
              LEFT JOIN pls_requisicao requisicao
                ON requisicao.nr_sequencia = execucao.nr_seq_requisicao
             WHERE conta.nr_sequencia IN (
                   SELECT nr FROM JSON_TABLE(p_contas, '$[*]' COLUMNS (nr NUMBER PATH '$'))
             )
             ORDER BY conta.nr_sequencia, requisicao.cd_senha, execucao.nr_seq_requisicao;
    END obter_autorizacoes_contas;

    PROCEDURE obter_ocorrencias_contas(p_contas IN CLOB, p_cursor OUT SYS_REFCURSOR) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT nr_seq_conta,
                   ie_tipo,
                   TO_CHAR(nr_codigo),
                   SUBSTR(ds_descricao_incons_ocor, 1, 255),
                   SUBSTR(ds_observacao, 1, 255),
                   nr_regra_oco
              FROM pls_conta_incons_ocorrencia_v
             WHERE nr_seq_conta IN (
                   SELECT nr FROM JSON_TABLE(p_contas, '$[*]' COLUMNS (nr NUMBER PATH '$'))
             )
               AND nr_seq_proc IS NULL
               AND nr_seq_mat IS NULL
             ORDER BY nr_seq_conta, nr_ocorrencia, nr_codigo;
    END obter_ocorrencias_contas;

    PROCEDURE obter_guias_atuais(
        p_nr_id_transacao IN NUMBER,
        p_dt_atendimento_de IN DATE,
        p_dt_atendimento_ate IN DATE,
        p_analises IN CLOB,
        p_cursor OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT DISTINCT conta.nr_seq_analise,
                            conta.cd_guia,
                            requisicao.cd_senha,
                            execucao.nr_seq_requisicao,
                            conta.nr_sequencia
              FROM pls_conta conta
              LEFT JOIN pls_guia_plano guia
                ON guia.nr_sequencia = conta.nr_seq_guia
              LEFT JOIN pls_execucao_requisicao execucao
                ON execucao.nr_seq_guia = guia.nr_sequencia
              LEFT JOIN pls_requisicao requisicao
                ON requisicao.nr_sequencia = execucao.nr_seq_requisicao
             WHERE EXISTS (
                   SELECT 1
                     FROM pls_analise_conta_temp atual
                    WHERE atual.nr_id_transacao = p_nr_id_transacao
                      AND atual.nr_sequencia = conta.nr_seq_analise
                      AND atual.nr_sequencia IN (
                          SELECT nr FROM JSON_TABLE(p_analises, '$[*]' COLUMNS (nr NUMBER PATH '$'))
                      )
             )
               AND (p_dt_atendimento_de IS NULL OR conta.dt_atendimento >= p_dt_atendimento_de)
               AND (p_dt_atendimento_ate IS NULL OR conta.dt_atendimento < p_dt_atendimento_ate + 1)
             ORDER BY conta.nr_seq_analise, conta.cd_guia, requisicao.cd_senha,
                      execucao.nr_seq_requisicao, conta.nr_sequencia;
    END obter_guias_atuais;

    PROCEDURE obter_detalhes_em_lote(
        p_contas_anteriores IN CLOB,
        p_contas_atuais IN CLOB,
        p_nr_id_transacao IN NUMBER,
        p_dt_atendimento_de IN DATE,
        p_dt_atendimento_ate IN DATE,
        p_analises IN CLOB,
        p_detalhes OUT SYS_REFCURSOR,
        p_itens OUT SYS_REFCURSOR,
        p_autorizacoes OUT SYS_REFCURSOR,
        p_ocorrencias OUT SYS_REFCURSOR,
        p_guias_atuais OUT SYS_REFCURSOR
    ) IS
    BEGIN
        obter_detalhes_contas(p_contas_anteriores, p_detalhes);
        obter_itens_contas(p_contas_anteriores, p_itens);
        obter_autorizacoes_contas(p_contas_anteriores, p_autorizacoes);
        obter_ocorrencias_contas(p_contas_atuais, p_ocorrencias);
        obter_guias_atuais(
            p_nr_id_transacao,
            p_dt_atendimento_de,
            p_dt_atendimento_ate,
            p_analises,
            p_guias_atuais
        );
    END obter_detalhes_em_lote;
END interface_aud_seg_cons_hist_pck;
/
