/* Regras de elegibilidade e classificação da busca de Segunda Consulta. */
CREATE OR REPLACE PACKAGE interface_aud_seg_cons_busca_pck AS
    PROCEDURE obter_analises_candidatas(
        p_cd_estabelecimento IN NUMBER,
        p_nr_seq_analise IN NUMBER,
        p_cd_prestador IN VARCHAR2,
        p_dt_atendimento_de IN DATE,
        p_dt_atendimento_ate IN DATE,
        p_cursor OUT SYS_REFCURSOR
    );

    PROCEDURE classificar_guias(
        p_dados IN CLOB,
        p_ie_comparador IN VARCHAR2,
        p_qt_dias IN NUMBER,
        p_qt_dias_min IN NUMBER,
        p_qt_dias_max IN NUMBER,
        p_cursor OUT SYS_REFCURSOR
    );
END interface_aud_seg_cons_busca_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_aud_seg_cons_busca_pck AS
    PROCEDURE obter_analises_candidatas(
        p_cd_estabelecimento IN NUMBER,
        p_nr_seq_analise IN NUMBER,
        p_cd_prestador IN VARCHAR2,
        p_dt_atendimento_de IN DATE,
        p_dt_atendimento_ate IN DATE,
        p_cursor OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT DISTINCT analise.nr_sequencia, analise.dt_analise
              FROM pls_analise_conta analise
              LEFT JOIN pls_analise_conta_temp analise_temp
                ON analise_temp.nr_sequencia = analise.nr_sequencia
               AND analise_temp.nr_id_transacao = (
                    SELECT MAX(atual.nr_id_transacao)
                      FROM pls_analise_conta_temp atual
                     WHERE atual.nr_sequencia = analise.nr_sequencia
               )
              JOIN pls_grupo_auditor grupo
                ON grupo.nr_sequencia = NVL(
                    analise_temp.nr_seq_grupo_auditor,
                    analise.nr_seq_grupo_auditor
               )
               AND grupo.cd_estabelecimento = analise.cd_estabelecimento
               AND grupo.ie_situacao = 'A'
              JOIN pls_classif_grupo_auditor classificacao_core
                ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
               AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
               AND classificacao_core.ie_situacao = 'A'
              JOIN interface_classificacao_grupo_auditor classificacao
                ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
               AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
               AND classificacao.ie_situacao = 'A'
              JOIN interface_grupo_auditor_config configuracao
                ON configuracao.nr_seq_grupo_auditor = grupo.nr_sequencia
               AND configuracao.nr_seq_classificacao = grupo.nr_seq_classificacao
               AND configuracao.cd_estabelecimento = grupo.cd_estabelecimento
               AND configuracao.ie_situacao = 'A'
               AND configuracao.ie_papel = 'S'
             WHERE analise.cd_estabelecimento = p_cd_estabelecimento
               AND (p_nr_seq_analise IS NULL
                    OR analise.nr_sequencia = p_nr_seq_analise)
               AND (TRIM(p_cd_prestador) IS NULL
                    OR analise.nr_seq_prestador = (
                        SELECT CASE WHEN COUNT(DISTINCT prestador.nr_sequencia) = 1
                                    THEN MIN(prestador.nr_sequencia) ELSE -1 END
                          FROM pls_prestador prestador
                         WHERE TRIM(TO_CHAR(prestador.cd_prestador)) = TRIM(p_cd_prestador)
                           AND EXISTS (
                                SELECT 1
                                  FROM pls_prestador_pf_pj_v relacao
                                 WHERE relacao.nr_sequencia = prestador.nr_sequencia
                                   AND relacao.cd_estabelecimento = p_cd_estabelecimento
                                   AND relacao.ie_tipo_relacao <> 'F'
                                   AND relacao.ie_situacao = 'A'
                                   AND (relacao.dt_exclusao IS NULL
                                        OR relacao.dt_exclusao > SYSDATE)
                           )
                    ))
               AND EXISTS (
                    SELECT 1
                      FROM pls_conta conta
                     WHERE conta.nr_seq_analise = analise.nr_sequencia
                       AND conta.dt_atendimento >= p_dt_atendimento_de
                       AND conta.dt_atendimento < p_dt_atendimento_ate + 1
               );
    END obter_analises_candidatas;

    PROCEDURE classificar_guias(
        p_dados IN CLOB,
        p_ie_comparador IN VARCHAR2,
        p_qt_dias IN NUMBER,
        p_qt_dias_min IN NUMBER,
        p_qt_dias_max IN NUMBER,
        p_cursor OUT SYS_REFCURSOR
    ) IS
        v_comparador VARCHAR2(2) := TRIM(p_ie_comparador);
    BEGIN
        IF v_comparador IS NOT NULL AND v_comparador NOT IN ('<', '<=', '=', '>=', '>') THEN
            RAISE_APPLICATION_ERROR(-20501, 'Comparador de intervalo inválido.');
        END IF;
        IF v_comparador IS NOT NULL AND p_qt_dias IS NULL THEN
            RAISE_APPLICATION_ERROR(-20502, 'Informe a quantidade de dias do comparador.');
        END IF;
        IF p_qt_dias_min IS NOT NULL AND p_qt_dias_max IS NOT NULL
           AND p_qt_dias_min > p_qt_dias_max THEN
            RAISE_APPLICATION_ERROR(-20503, 'O intervalo mínimo deve ser menor ou igual ao máximo.');
        END IF;

        OPEN p_cursor FOR
            WITH guias_contas AS (
                SELECT guia.nr_seq_analise,
                       guia.ordem_guia,
                       guia.nr_seq_guia,
                       guia.chave_fallback,
                       guia.cd_guia,
                       guia.nr_seq_conta,
                       CASE
                           WHEN guia.nr_seq_guia IS NOT NULL
                           THEN 'G:' || TO_CHAR(guia.nr_seq_guia)
                           WHEN guia.chave_fallback IS NOT NULL
                           THEN 'F:' || guia.chave_fallback
                       END identidade_guia
                  FROM JSON_TABLE(
                       p_dados,
                       '$.auditorias[*]' COLUMNS (
                           nr_seq_analise NUMBER PATH '$.analise',
                           NESTED PATH '$.guias[*]' COLUMNS (
                               ordem_guia FOR ORDINALITY,
                               nr_seq_guia NUMBER PATH '$.sequencia' NULL ON ERROR,
                               chave_fallback VARCHAR2(4000) PATH '$.chaveAlternativa',
                               cd_guia VARCHAR2(255) PATH '$.numero',
                               NESTED PATH '$.contas[*]' COLUMNS (
                                   nr_seq_conta VARCHAR2(100) PATH '$'
                               )
                           )
                       )
                  ) guia
            ), intervalos_payload AS (
                SELECT intervalo.nr_seq_analise,
                       intervalo.nr_seq_conta,
                       intervalo.qt_dias
                  FROM JSON_TABLE(
                       p_dados,
                       '$.auditorias[*]' COLUMNS (
                           nr_seq_analise NUMBER PATH '$.analise',
                           NESTED PATH '$.intervalos[*]' COLUMNS (
                               nr_seq_conta VARCHAR2(100) PATH '$.conta',
                               qt_dias NUMBER PATH '$.dias'
                           )
                       )
                  ) intervalo
            ), intervalos_banco AS (
                SELECT guia.nr_seq_analise,
                       guia.nr_seq_conta,
                       TRUNC(atual.dt_atendimento) - TRUNC(anterior.dt_atendimento) qt_dias
                  FROM guias_contas guia
                  JOIN pls_conta atual
                    ON atual.nr_sequencia = TO_NUMBER(guia.nr_seq_conta)
                   AND atual.nr_seq_analise = guia.nr_seq_analise
                  JOIN pls_conta anterior
                    ON anterior.nr_seq_prestador = atual.nr_seq_prestador
                   AND anterior.nr_seq_segurado = atual.nr_seq_segurado
                   AND anterior.dt_atendimento < atual.dt_atendimento
                   AND (anterior.nr_seq_analise IS NULL
                        OR anterior.nr_seq_analise <> atual.nr_seq_analise)
                 WHERE NOT JSON_EXISTS(p_dados, '$.auditorias[*].intervalos')
            ), intervalos AS (
                SELECT nr_seq_analise, nr_seq_conta, qt_dias
                  FROM intervalos_payload
                UNION ALL
                SELECT nr_seq_analise, TO_CHAR(nr_seq_conta), qt_dias
                  FROM intervalos_banco
            ), intervalos_correspondentes AS (
                SELECT guia.nr_seq_analise,
                       guia.ordem_guia,
                       guia.nr_seq_guia,
                       guia.cd_guia,
                       guia.identidade_guia,
                       MIN(CASE
                           WHEN intervalo.qt_dias IS NOT NULL
                            AND ((v_comparador IS NULL
                                  AND p_qt_dias IS NULL
                                  AND p_qt_dias_min IS NULL
                                  AND p_qt_dias_max IS NULL)
                              OR (v_comparador = '<' AND intervalo.qt_dias < p_qt_dias)
                              OR (v_comparador = '<=' AND intervalo.qt_dias <= p_qt_dias)
                              OR (v_comparador = '=' AND intervalo.qt_dias = p_qt_dias)
                              OR (v_comparador = '>=' AND intervalo.qt_dias >= p_qt_dias)
                              OR (v_comparador = '>' AND intervalo.qt_dias > p_qt_dias)
                              OR (v_comparador IS NULL
                                  AND (p_qt_dias_min IS NULL OR intervalo.qt_dias >= p_qt_dias_min)
                                  AND (p_qt_dias_max IS NULL OR intervalo.qt_dias <= p_qt_dias_max)))
                           THEN intervalo.qt_dias
                       END) intervalo_correspondente
                  FROM guias_contas guia
                  LEFT JOIN intervalos intervalo
                    ON intervalo.nr_seq_analise = guia.nr_seq_analise
                   AND intervalo.nr_seq_conta = guia.nr_seq_conta
                 GROUP BY guia.nr_seq_analise,
                          guia.ordem_guia,
                          guia.nr_seq_guia,
                          guia.cd_guia,
                          guia.identidade_guia
            ), resultados AS (
                SELECT correspondentes.nr_seq_analise,
                       correspondentes.ordem_guia,
                       correspondentes.nr_seq_guia,
                       correspondentes.cd_guia,
                       correspondentes.identidade_guia,
                       CASE
                           WHEN v_comparador IS NULL
                            AND p_qt_dias IS NULL
                            AND p_qt_dias_min IS NULL
                            AND p_qt_dias_max IS NULL THEN 'S'
                           WHEN correspondentes.intervalo_correspondente IS NOT NULL THEN 'S'
                           ELSE 'N'
                       END selecionada,
                       correspondentes.intervalo_correspondente
                  FROM intervalos_correspondentes correspondentes
            ), identidades_selecionadas AS (
                SELECT DISTINCT identidade_guia
                  FROM resultados
                 WHERE selecionada = 'S'
                   AND identidade_guia IS NOT NULL
            ), contas_sem_guia AS (
                SELECT COUNT(DISTINCT nr_seq_conta) qtd_contas_sem_guia
                  FROM guias_contas
                 WHERE identidade_guia IS NULL
            ), resumo AS (
                SELECT COUNT(DISTINCT CASE WHEN resultado.selecionada = 'S'
                                           THEN resultado.identidade_guia END) selecionadas,
                       COUNT(DISTINCT CASE WHEN resultado.selecionada = 'N'
                                                AND resultado.identidade_guia IS NOT NULL
                                                AND selecionada.identidade_guia IS NULL
                                           THEN resultado.identidade_guia END) nao_selecionadas
                  FROM resultados resultado
                  LEFT JOIN identidades_selecionadas selecionada
                    ON selecionada.identidade_guia = resultado.identidade_guia
            )
            SELECT 'G' tipo_linha,
                   resultado.nr_seq_analise,
                   resultado.ordem_guia,
                   resultado.nr_seq_guia,
                   CAST(NULL AS VARCHAR2(4000)),
                   resultado.cd_guia,
                   resultado.selecionada,
                   resultado.intervalo_correspondente,
                   CAST(NULL AS NUMBER) qtd_selecionadas,
                   CAST(NULL AS NUMBER) qtd_nao_selecionadas,
                   CAST(NULL AS NUMBER) qtd_contas_sem_guia
              FROM resultados resultado
            UNION ALL
            SELECT 'R',
                   CAST(NULL AS NUMBER),
                   CAST(NULL AS NUMBER),
                   CAST(NULL AS NUMBER),
                   CAST(NULL AS VARCHAR2(4000)),
                   CAST(NULL AS VARCHAR2(255)),
                   CAST(NULL AS VARCHAR2(1)),
                   CAST(NULL AS NUMBER),
                   resumo.selecionadas,
                   resumo.nao_selecionadas,
                   contas_sem_guia.qtd_contas_sem_guia
              FROM resumo
              CROSS JOIN contas_sem_guia
             ORDER BY 1, 2, 3;
    END classificar_guias;
END interface_aud_seg_cons_busca_pck;
/
