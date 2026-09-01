CREATE OR REPLACE PROCEDURE interface_obter_tb_busca_listagem (
    p_ds_param_busca      IN VARCHAR2,
    p_nm_usuario          IN VARCHAR2,
    p_cd_estabelecimento  IN NUMBER,
    p_nr_id_transacao     IN OUT NUMBER,
    c1                    OUT SYS_REFCURSOR
) IS
    PRAGMA AUTONOMOUS_TRANSACTION;
BEGIN
    alimenta_tb_busca_analise_js(
        ds_param_busca_p       => p_ds_param_busca,
        nm_usuario_p           => p_nm_usuario,
        cd_estabelecimento_p   => p_cd_estabelecimento,
        nr_id_transacao_p      => p_nr_id_transacao
    );

    COMMIT;

    OPEN c1 FOR
        WITH grupos_permitidos AS (
            SELECT nr_sequencia
            FROM pls_grupo_auditor
            WHERE nr_seq_classificacao = 10
        )
        SELECT
            a.nr_sequencia AS analise,
            SUBSTR(obter_nome_usuario(b.nm_auditor_atual), 1, 255) AS responsavel,
            a.nr_seq_lote_protocolo AS lote,
            CASE
                WHEN UPPER(SUBSTR(obter_valor_dominio(1746, a.ie_tipo_guia), 1, 255)) LIKE '%INTERNA%'
                    THEN 'CONTA DE INTERNAÇÃO'
                ELSE 'CONTA AMBULATORIAL'
            END AS tipo,
            SUBSTR(pls_obter_nome_grupo_auditor(b.nr_seq_grupo), 1, 255) AS grupo_resp,
            pls_obter_dados_prestador(a.nr_seq_prestador, 'N') AS prestador,
            a.nm_cooperativa AS cooperativa,
            a.ds_origem_analise AS intercambio,
            a.dt_analise AS dt_recebimento,
            b.dt_inicio_analise AS dt_inicio,
            b.dt_final_analise AS dt_fim,
            a.ds_vl_apresentado AS vl_original,
            a.vl_acatado AS vl_calculado,
            a.vl_recursado AS vl_glosa,
            a.vl_liberado AS vl_final,
            SUBSTR(obter_valor_dominio(3783, a.ie_status), 1, 255) AS situacao
        FROM pls_analise_conta_temp a
        INNER JOIN pls_auditoria_conta_grupo b
            ON b.nr_seq_analise = a.nr_sequencia
           AND b.nr_seq_grupo = a.nr_seq_grupo_auditor
        WHERE a.nr_id_transacao = p_nr_id_transacao
          AND b.nr_seq_grupo IN (
              SELECT nr_sequencia
              FROM grupos_permitidos
          );
END interface_obter_tb_busca_listagem;
/
