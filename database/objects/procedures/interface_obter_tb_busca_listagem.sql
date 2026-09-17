/* Responsável por preparar os dados temporários usados na pesquisa de auditorias. */
CREATE OR REPLACE PROCEDURE interface_obter_tb_busca_listagem (
    p_ds_param_busca      IN VARCHAR2,
    p_nm_usuario          IN VARCHAR2,
    p_cd_estabelecimento  IN NUMBER,
    p_nr_id_transacao     IN OUT NUMBER,
    c1                    OUT SYS_REFCURSOR
) IS
    PRAGMA AUTONOMOUS_TRANSACTION;
    v_ds_param_busca VARCHAR2(32767);
    v_status_param_inicio PLS_INTEGER;
    v_status_param_fim PLS_INTEGER;
    v_situacao_analise PLS_INTEGER := 0;
    v_valor_filtro VARCHAR2(40);
    v_valor_de NUMBER;
    v_valor_ate NUMBER;
    PROCEDURE remover_parametro(p_nome VARCHAR2) IS
        v_inicio PLS_INTEGER;
        v_fim PLS_INTEGER;
    BEGIN
        v_inicio := INSTR(v_ds_param_busca, p_nome || '=');
        IF v_inicio > 0 THEN
            v_fim := INSTR(v_ds_param_busca, ';', v_inicio);
            v_ds_param_busca := SUBSTR(v_ds_param_busca, 1, v_inicio - 1) || SUBSTR(v_ds_param_busca, v_fim + 1);
        END IF;
    END;
BEGIN
    v_ds_param_busca := p_ds_param_busca;
    -- A rotina nativa já aplica "Pendentes" e "Assumidas" usando o
    -- usuário informado. A camada de apresentação abaixo não pode
    -- descartar esses resultados por serem de grupos não técnicos.
    IF INSTR(p_ds_param_busca, 'situacao_analise_rg.ItemIndex=1;') > 0 THEN
        v_situacao_analise := 1;
    ELSIF INSTR(p_ds_param_busca, 'situacao_analise_rg.ItemIndex=2;') > 0 THEN
        v_situacao_analise := 2;
    END IF;
    v_valor_filtro := REGEXP_SUBSTR(p_ds_param_busca, '(^|;)valor_filtro=([^;]*)', 1, 1, NULL, 2);
    v_valor_de := TO_NUMBER(REPLACE(REGEXP_SUBSTR(p_ds_param_busca, '(^|;)valor_de=([^;]*)', 1, 1, NULL, 2), ',', '.'), '999999999999999999D999999', 'NLS_NUMERIC_CHARACTERS=''.,''');
    v_valor_ate := TO_NUMBER(REPLACE(REGEXP_SUBSTR(p_ds_param_busca, '(^|;)valor_ate=([^;]*)', 1, 1, NULL, 2), ',', '.'), '999999999999999999D999999', 'NLS_NUMERIC_CHARACTERS=''.,''');
    remover_parametro('valor_filtro');
    remover_parametro('valor_de');
    remover_parametro('valor_ate');
    v_status_param_inicio := INSTR(v_ds_param_busca, 'ie_tipo_situacao=');
    IF v_status_param_inicio > 0 THEN
        v_status_param_fim := INSTR(v_ds_param_busca, ';', v_status_param_inicio);
        v_ds_param_busca := SUBSTR(v_ds_param_busca, 1, v_status_param_inicio - 1)
            || SUBSTR(v_ds_param_busca, v_status_param_fim + 1);
    END IF;
    alimenta_tb_busca_analise_js(
        ds_param_busca_p       => v_ds_param_busca,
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
        ),
        auditorias_classificadas AS (
            SELECT
                a.*,
                b.nm_auditor_atual,
                b.nr_seq_grupo AS nr_seq_grupo_atual,
                b.dt_inicio_analise,
                b.dt_final_analise,
                b.nr_seq_ordem AS nr_seq_ordem_atual,
                CASE
                    WHEN b.nr_seq_grupo IN (
                        SELECT nr_sequencia
                        FROM grupos_permitidos
                    ) THEN 'SITUACAO_ANALISE'
                    WHEN b.nr_seq_grupo IS NULL
                     AND NOT EXISTS (
                         SELECT 1
                         FROM pls_auditoria_conta_grupo b_pendente
                         WHERE b_pendente.nr_seq_analise = a.nr_sequencia
                           AND b_pendente.dt_liberacao IS NULL
                     ) THEN 'SITUACAO_ANALISE'
                    WHEN EXISTS (
                        SELECT 1
                        FROM pls_auditoria_conta_grupo b_tecnica
                        INNER JOIN pls_grupo_auditor g_tecnica
                            ON g_tecnica.nr_sequencia = b_tecnica.nr_seq_grupo
                        WHERE b_tecnica.nr_seq_analise = a.nr_sequencia
                          AND g_tecnica.nr_seq_classificacao = 10
                          AND b_tecnica.dt_liberacao IS NOT NULL
                    ) THEN 'AUDITORIA_TECNICA_FINALIZADA'
                    ELSE 'ETAPA_ANTERIOR_AUDITORIA_TECNICA'
                END AS tipo_situacao
            FROM pls_analise_conta_temp a
            LEFT JOIN pls_auditoria_conta_grupo b
                ON b.nr_seq_analise = a.nr_sequencia
               AND b.nr_seq_grupo = a.nr_seq_grupo_auditor
               AND b.nr_sequencia = (
                   SELECT MAX(grupo_atual.nr_sequencia)
                   FROM pls_auditoria_conta_grupo grupo_atual
                   WHERE grupo_atual.nr_seq_analise = a.nr_sequencia
                     AND grupo_atual.nr_seq_grupo = a.nr_seq_grupo_auditor
               )
            WHERE a.nr_id_transacao = p_nr_id_transacao
        )
        SELECT
            a.nr_sequencia AS analise,
            SUBSTR(obter_nome_usuario(a.nm_auditor_atual), 1, 255) AS responsavel,
            a.nr_seq_lote_protocolo AS lote,
            SUBSTR(obter_valor_dominio(1746, a.ie_tipo_guia), 1, 255) AS tipo,
            SUBSTR(pls_obter_nome_grupo_auditor(a.nr_seq_grupo_atual), 1, 255) AS grupo_resp,
            pls_obter_dados_prestador(a.nr_seq_prestador, 'N') AS prestador,
            a.nm_cooperativa AS cooperativa,
            a.ds_origem_analise AS intercambio,
            a.dt_analise AS dt_recebimento,
            a.dt_inicio_analise AS dt_inicio,
            a.dt_final_analise AS dt_fim,
            a.ds_vl_apresentado AS vl_original,
            a.vl_acatado AS vl_calculado,
            a.vl_recursado AS vl_glosa,
            a.vl_liberado AS vl_final,
            CASE a.tipo_situacao
                WHEN 'SITUACAO_ANALISE' THEN SUBSTR(obter_valor_dominio(3783, a.ie_status), 1, 255)
                WHEN 'AUDITORIA_TECNICA_FINALIZADA' THEN 'Auditoria técnica finalizada'
                ELSE 'Em etapa anterior à auditoria técnica'
            END AS situacao,
            a.tipo_situacao
            ,a.nr_seq_protocolo AS protocolo_lote
            ,a.cd_guia AS guia_operadora
            ,a.nm_segurado AS beneficiario
            ,a.nr_seq_segurado AS cod_beneficiario
            ,a.dt_analise AS dt_inicio_auditoria
            ,CASE
                WHEN UPPER(SUBSTR(obter_valor_dominio(1746, a.ie_tipo_guia), 1, 255)) LIKE '%INTERNA%'
                    THEN 'CONTA DE INTERNAÇÃO'
                ELSE 'CONTA AMBULATORIAL'
             END AS tipo_conta
        FROM auditorias_classificadas a
        WHERE (
              (
                  INSTR(p_ds_param_busca, 'ds_status=') = 0
                  AND INSTR(p_ds_param_busca, 'ie_tipo_situacao=') = 0
              )
              OR (
                  INSTR(p_ds_param_busca, 'ds_status=') > 0
                  AND (
                      a.nr_seq_grupo_atual IN (SELECT nr_sequencia FROM grupos_permitidos)
                      OR (
                          a.nr_seq_grupo_atual IS NULL
                          AND NOT EXISTS (
                              SELECT 1
                              FROM pls_auditoria_conta_grupo b_pendente
                              WHERE b_pendente.nr_seq_analise = a.nr_sequencia
                                AND b_pendente.dt_liberacao IS NULL
                          )
                      )
                  )
              )
              OR (
                  INSTR(p_ds_param_busca, 'AUDITORIA_TECNICA_FINALIZADA') > 0
                  AND a.nr_seq_grupo_atual NOT IN (SELECT nr_sequencia FROM grupos_permitidos)
                  AND NOT (
                      a.nr_seq_grupo_atual IS NULL
                      AND NOT EXISTS (
                          SELECT 1
                          FROM pls_auditoria_conta_grupo b_pendente
                          WHERE b_pendente.nr_seq_analise = a.nr_sequencia
                            AND b_pendente.dt_liberacao IS NULL
                      )
                  )
                  AND EXISTS (
                      SELECT 1
                      FROM pls_auditoria_conta_grupo b_tecnica_status
                      INNER JOIN pls_grupo_auditor g_tecnica_status
                          ON g_tecnica_status.nr_sequencia = b_tecnica_status.nr_seq_grupo
                      WHERE b_tecnica_status.nr_seq_analise = a.nr_sequencia
                        AND g_tecnica_status.nr_seq_classificacao = 10
                        AND b_tecnica_status.dt_liberacao IS NOT NULL
                  )
              )
              OR (
                  INSTR(p_ds_param_busca, 'ETAPA_ANTERIOR_AUDITORIA_TECNICA') > 0
                  AND a.nr_seq_grupo_atual NOT IN (SELECT nr_sequencia FROM grupos_permitidos)
                  AND NOT (
                      a.nr_seq_grupo_atual IS NULL
                      AND NOT EXISTS (
                          SELECT 1
                          FROM pls_auditoria_conta_grupo b_pendente
                          WHERE b_pendente.nr_seq_analise = a.nr_sequencia
                            AND b_pendente.dt_liberacao IS NULL
                      )
                  )
                  AND NOT EXISTS (
                      SELECT 1
                      FROM pls_auditoria_conta_grupo b_tecnica_status
                      INNER JOIN pls_grupo_auditor g_tecnica_status
                          ON g_tecnica_status.nr_sequencia = b_tecnica_status.nr_seq_grupo
                      WHERE b_tecnica_status.nr_seq_analise = a.nr_sequencia
                        AND g_tecnica_status.nr_seq_classificacao = 10
                        AND b_tecnica_status.dt_liberacao IS NOT NULL
                  )
              )
          )
          AND (v_valor_filtro IS NULL OR v_valor_filtro NOT IN ('presentedValue','calculatedValue','discountedValue','releasedValue')
               OR v_valor_de IS NULL OR CASE v_valor_filtro WHEN 'presentedValue' THEN a.ds_vl_apresentado WHEN 'calculatedValue' THEN a.vl_acatado WHEN 'discountedValue' THEN a.vl_recursado WHEN 'releasedValue' THEN a.vl_liberado END >= v_valor_de)
          AND (v_valor_filtro IS NULL OR v_valor_filtro NOT IN ('presentedValue','calculatedValue','discountedValue','releasedValue')
               OR v_valor_ate IS NULL OR CASE v_valor_filtro WHEN 'presentedValue' THEN a.ds_vl_apresentado WHEN 'calculatedValue' THEN a.vl_acatado WHEN 'discountedValue' THEN a.vl_recursado WHEN 'releasedValue' THEN a.vl_liberado END <= v_valor_ate)
          AND (
              v_situacao_analise IN (1, 2)
              OR a.nr_seq_grupo_atual IN (
                    SELECT nr_sequencia
                    FROM grupos_permitidos
                 )
              OR EXISTS (
                    SELECT 1
                    FROM pls_auditoria_conta_grupo b_tecnica_finalizada
                    INNER JOIN pls_grupo_auditor g_tecnica_finalizada
                        ON g_tecnica_finalizada.nr_sequencia = b_tecnica_finalizada.nr_seq_grupo
                    WHERE b_tecnica_finalizada.nr_seq_analise = a.nr_sequencia
                      AND g_tecnica_finalizada.nr_seq_classificacao = 10
                      AND b_tecnica_finalizada.dt_liberacao IS NOT NULL
                      AND (
                          a.nr_seq_grupo_atual IS NULL
                          OR a.nr_seq_ordem_atual > b_tecnica_finalizada.nr_seq_ordem
                      )
                 )
              OR EXISTS (
                    SELECT 1
                    FROM pls_auditoria_conta_grupo b_tecnica_fluxo
                    INNER JOIN pls_grupo_auditor g_tecnica_fluxo
                        ON g_tecnica_fluxo.nr_sequencia = b_tecnica_fluxo.nr_seq_grupo
                    WHERE b_tecnica_fluxo.nr_seq_analise = a.nr_sequencia
                      AND g_tecnica_fluxo.nr_seq_classificacao = 10
                    AND a.nr_seq_ordem_atual <= b_tecnica_fluxo.nr_seq_ordem
                 )
          );
END interface_obter_tb_busca_listagem;
/
