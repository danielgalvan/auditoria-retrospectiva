/* Registro durável dos lotes de decisão; o índice único da tabela arbitra concorrência entre workers. */
CREATE OR REPLACE PACKAGE interface_auditoria_lote_decisao_pck AS
    PROCEDURE registrar (
        nr_id_operacao_p IN VARCHAR2,
        nm_conexao_p IN VARCHAR2,
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN NUMBER,
        nm_usuario_p IN VARCHAR2,
        ie_operacao_p IN VARCHAR2,
        ie_finalidade_p IN VARCHAR2,
        ds_detalhes_json_p IN CLOB,
        qt_total_p IN NUMBER,
        ie_aceito_p OUT VARCHAR2
    );
    PROCEDURE marcar_executando (
        nr_id_operacao_p IN VARCHAR2,
        ie_aceito_p OUT VARCHAR2
    );
    PROCEDURE atualizar (
        nr_id_operacao_p IN VARCHAR2,
        qt_processado_p IN NUMBER,
        qt_sucesso_p IN NUMBER,
        qt_falha_p IN NUMBER,
        ds_resultado_json_p IN CLOB
    );
    PROCEDURE concluir (
        nr_id_operacao_p IN VARCHAR2,
        nr_id_transacao_final_p IN NUMBER,
        qt_processado_p IN NUMBER,
        qt_sucesso_p IN NUMBER,
        qt_falha_p IN NUMBER,
        ds_resultado_json_p IN CLOB
    );
    PROCEDURE falhar (
        nr_id_operacao_p IN VARCHAR2,
        ds_erro_p IN VARCHAR2,
        ds_resultado_json_p IN CLOB DEFAULT NULL
    );
    PROCEDURE descartar (nr_id_operacao_p IN VARCHAR2);
    PROCEDURE obter_ativo (
        nm_conexao_p IN VARCHAR2,
        nr_seq_analise_p IN NUMBER,
        c1 OUT SYS_REFCURSOR
    );
    PROCEDURE listar (
        nm_conexao_p IN VARCHAR2,
        nm_usuario_p IN VARCHAR2,
        qt_limite_p IN NUMBER,
        c1 OUT SYS_REFCURSOR
    );
END interface_auditoria_lote_decisao_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_lote_decisao_pck AS
    c_ttl_dias CONSTANT NUMBER := 1;
    c_fila_interrupcao_minutos CONSTANT NUMBER := 60;
    c_execucao_interrupcao_horas CONSTANT NUMBER := 12;
    c_mensagem_interrupcao CONSTANT VARCHAR2(1000) :=
        'O lote foi interrompido. Atualize a análise e confira os itens antes de tentar novamente.';

    PROCEDURE limpar_expirados IS
    BEGIN
        UPDATE interface_auditoria_lote_decisao
           SET ie_status = 'failed',
               ds_erro = c_mensagem_interrupcao,
               dt_atualizacao = SYSTIMESTAMP,
               dt_finalizacao = SYSTIMESTAMP
         WHERE ie_status IN ('queued', 'running')
           AND (
                (ie_status = 'queued' AND dt_atualizacao <
                    SYSTIMESTAMP - NUMTODSINTERVAL(c_fila_interrupcao_minutos, 'MINUTE'))
                OR
                (ie_status = 'running' AND dt_atualizacao <
                    SYSTIMESTAMP - NUMTODSINTERVAL(c_execucao_interrupcao_horas, 'HOUR'))
           );

        DELETE FROM interface_auditoria_lote_decisao
         WHERE ie_status IN ('completed', 'failed')
           AND dt_atualizacao < SYSTIMESTAMP - NUMTODSINTERVAL(c_ttl_dias, 'DAY');
    END limpar_expirados;

    PROCEDURE registrar (
        nr_id_operacao_p IN VARCHAR2,
        nm_conexao_p IN VARCHAR2,
        nr_seq_analise_p IN NUMBER,
        nr_id_transacao_p IN NUMBER,
        nm_usuario_p IN VARCHAR2,
        ie_operacao_p IN VARCHAR2,
        ie_finalidade_p IN VARCHAR2,
        ds_detalhes_json_p IN CLOB,
        qt_total_p IN NUMBER,
        ie_aceito_p OUT VARCHAR2
    ) IS
    BEGIN
        limpar_expirados;
        INSERT INTO interface_auditoria_lote_decisao (
            nr_id_operacao, nm_conexao, nr_seq_analise, nr_id_transacao,
            nm_usuario, ie_operacao, ie_finalidade, ds_detalhes_json,
            ie_status, qt_processado, qt_total, qt_sucesso, qt_falha,
            dt_criacao, dt_atualizacao
        ) VALUES (
            nr_id_operacao_p, nm_conexao_p, nr_seq_analise_p, nr_id_transacao_p,
            SUBSTR(nm_usuario_p, 1, 30), ie_operacao_p, ie_finalidade_p,
            ds_detalhes_json_p, 'queued', 0, qt_total_p, 0, 0,
            SYSTIMESTAMP, SYSTIMESTAMP
        );
        ie_aceito_p := 'S';
    EXCEPTION
        WHEN DUP_VAL_ON_INDEX THEN
            ie_aceito_p := 'N';
    END registrar;

    PROCEDURE marcar_executando (
        nr_id_operacao_p IN VARCHAR2,
        ie_aceito_p OUT VARCHAR2
    ) IS
    BEGIN
        UPDATE interface_auditoria_lote_decisao
           SET ie_status = 'running',
               dt_atualizacao = SYSTIMESTAMP
         WHERE nr_id_operacao = nr_id_operacao_p
           AND ie_status = 'queued';
        ie_aceito_p := CASE WHEN SQL%ROWCOUNT = 1 THEN 'S' ELSE 'N' END;
    END marcar_executando;

    PROCEDURE atualizar (
        nr_id_operacao_p IN VARCHAR2,
        qt_processado_p IN NUMBER,
        qt_sucesso_p IN NUMBER,
        qt_falha_p IN NUMBER,
        ds_resultado_json_p IN CLOB
    ) IS
    BEGIN
        UPDATE interface_auditoria_lote_decisao
           SET ie_status = 'running',
               qt_processado = qt_processado_p,
               qt_sucesso = qt_sucesso_p,
               qt_falha = qt_falha_p,
               ds_resultado_json = ds_resultado_json_p,
               dt_atualizacao = SYSTIMESTAMP
         WHERE nr_id_operacao = nr_id_operacao_p
           AND ie_status IN ('queued', 'running');
    END atualizar;

    PROCEDURE concluir (
        nr_id_operacao_p IN VARCHAR2,
        nr_id_transacao_final_p IN NUMBER,
        qt_processado_p IN NUMBER,
        qt_sucesso_p IN NUMBER,
        qt_falha_p IN NUMBER,
        ds_resultado_json_p IN CLOB
    ) IS
    BEGIN
        UPDATE interface_auditoria_lote_decisao
           SET ie_status = 'completed',
               nr_id_transacao_final = nr_id_transacao_final_p,
               qt_processado = qt_processado_p,
               qt_sucesso = qt_sucesso_p,
               qt_falha = qt_falha_p,
               ds_resultado_json = ds_resultado_json_p,
               ds_erro = NULL,
               dt_atualizacao = SYSTIMESTAMP,
               dt_finalizacao = SYSTIMESTAMP
         WHERE nr_id_operacao = nr_id_operacao_p
           AND ie_status IN ('queued', 'running');
    END concluir;

    PROCEDURE falhar (
        nr_id_operacao_p IN VARCHAR2,
        ds_erro_p IN VARCHAR2,
        ds_resultado_json_p IN CLOB DEFAULT NULL
    ) IS
    BEGIN
        UPDATE interface_auditoria_lote_decisao
           SET ie_status = 'failed',
               ds_erro = SUBSTR(ds_erro_p, 1, 1000),
               ds_resultado_json = COALESCE(ds_resultado_json_p, ds_resultado_json),
               dt_atualizacao = SYSTIMESTAMP,
               dt_finalizacao = SYSTIMESTAMP
         WHERE nr_id_operacao = nr_id_operacao_p
           AND ie_status IN ('queued', 'running');
    END falhar;

    PROCEDURE descartar (nr_id_operacao_p IN VARCHAR2) IS
    BEGIN
        DELETE FROM interface_auditoria_lote_decisao
         WHERE nr_id_operacao = nr_id_operacao_p
           AND ie_status = 'queued';
    END descartar;

    PROCEDURE obter_ativo (
        nm_conexao_p IN VARCHAR2,
        nr_seq_analise_p IN NUMBER,
        c1 OUT SYS_REFCURSOR
    ) IS
    BEGIN
        limpar_expirados;
        OPEN c1 FOR
            SELECT nr_id_operacao, nm_conexao, nr_seq_analise,
                   COALESCE(nr_id_transacao_final, nr_id_transacao) nr_id_transacao,
                   ie_operacao, ie_finalidade, ds_detalhes_json, ie_status,
                   qt_processado, qt_total, qt_sucesso, qt_falha,
                   ds_resultado_json, ds_erro
              FROM interface_auditoria_lote_decisao
             WHERE nm_conexao = nm_conexao_p
               AND nr_seq_analise = nr_seq_analise_p
               AND ie_status IN ('queued', 'running');
    END obter_ativo;

    PROCEDURE listar (
        nm_conexao_p IN VARCHAR2,
        nm_usuario_p IN VARCHAR2,
        qt_limite_p IN NUMBER,
        c1 OUT SYS_REFCURSOR
    ) IS
    BEGIN
        limpar_expirados;
        OPEN c1 FOR
            SELECT nr_id_operacao, nm_conexao, nr_seq_analise,
                   COALESCE(nr_id_transacao_final, nr_id_transacao) nr_id_transacao,
                   ie_operacao, ie_finalidade, ds_detalhes_json, ie_status,
                   qt_processado, qt_total, qt_sucesso, qt_falha,
                   ds_resultado_json, ds_erro
              FROM (
                    SELECT b.*, ROW_NUMBER() OVER (ORDER BY dt_criacao DESC) rn
                      FROM interface_auditoria_lote_decisao b
                     WHERE nm_conexao = nm_conexao_p
                       AND UPPER(nm_usuario) = UPPER(nm_usuario_p)
                   )
             WHERE rn <= GREATEST(1, LEAST(NVL(qt_limite_p, 10), 100))
             ORDER BY rn;
    END listar;
END interface_auditoria_lote_decisao_pck;
/
