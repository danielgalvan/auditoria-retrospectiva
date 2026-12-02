/* Regras de identificação do cooperado e especialidades do prestador. */
CREATE OR REPLACE PACKAGE interface_auditoria_prestador_pck AS
    PROCEDURE obter_especialidades(
        p_nr_seq_prestadores IN CLOB,
        p_cursor OUT SYS_REFCURSOR
    );
    PROCEDURE obter_cooperados_por_contas(
        p_nr_seq_contas IN CLOB,
        p_cursor OUT SYS_REFCURSOR
    );
    PROCEDURE obter_cooperados_analise(
        p_nr_seq_analise IN NUMBER,
        p_cursor OUT SYS_REFCURSOR
    );
END interface_auditoria_prestador_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_auditoria_prestador_pck AS
    PROCEDURE obter_especialidades(
        p_nr_seq_prestadores IN CLOB,
        p_cursor OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT prestador.nr_seq_prestador,
                   especialidade.cd_especialidade,
                   especialidade.ds_especialidade,
                   prestador.ie_especialidade_princ,
                   medico_especialidade.nr_seq_prioridade
              FROM pls_prestador_med_espec prestador
              JOIN especialidade_medica especialidade
                ON especialidade.cd_especialidade = prestador.cd_especialidade
               AND especialidade.ie_situacao = 'A'
              LEFT JOIN medico_especialidade medico_especialidade
                ON medico_especialidade.cd_pessoa_fisica = prestador.cd_pessoa_fisica
               AND medico_especialidade.cd_especialidade = prestador.cd_especialidade
             WHERE prestador.nr_seq_prestador IN (
                   SELECT nr FROM JSON_TABLE(
                       p_nr_seq_prestadores, '$[*]' COLUMNS (nr NUMBER PATH '$')
                   )
             )
               AND (prestador.dt_inicio_vigencia IS NULL
                    OR TRUNC(prestador.dt_inicio_vigencia) <= TRUNC(SYSDATE))
               AND (prestador.dt_fim_vigencia IS NULL
                    OR TRUNC(prestador.dt_fim_vigencia) >= TRUNC(SYSDATE))
             ORDER BY prestador.nr_seq_prestador,
                      medico_especialidade.nr_seq_prioridade NULLS LAST,
                      especialidade.ds_especialidade;
    END obter_especialidades;

    PROCEDURE obter_cooperados(
        p_nr_seq_analise IN NUMBER,
        p_nr_seq_contas IN CLOB,
        p_cursor OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_cursor FOR
            WITH contas AS (
                SELECT conta.nr_sequencia,
                       conta.cd_guia,
                       conta.nr_seq_prestador_exec,
                       conta.nr_seq_segurado
                  FROM pls_conta conta
                 WHERE (p_nr_seq_analise IS NOT NULL
                        AND conta.nr_seq_analise = p_nr_seq_analise)
                    OR (p_nr_seq_analise IS NULL
                        AND conta.nr_sequencia IN (
                            SELECT nr FROM JSON_TABLE(
                                p_nr_seq_contas, '$[*]' COLUMNS (nr NUMBER PATH '$')
                            )
                        ))
            ), candidatos AS (
                SELECT conta.nr_sequencia nr_seq_conta,
                       conta.cd_guia,
                       CASE
                           WHEN prestador.cd_pessoa_fisica IS NOT NULL
                            AND cooperado.cd_pessoa_fisica = prestador.cd_pessoa_fisica
                           THEN 'F:' || cooperado.cd_pessoa_fisica
                           WHEN prestador.cd_cgc IS NOT NULL
                            AND cooperado.cd_cgc = prestador.cd_cgc
                           THEN 'J:' || cooperado.cd_cgc
                       END identidade,
                       CASE WHEN cooperado.nr_sequencia IS NOT NULL THEN
                           SUBSTR(pls_obter_dados_cooperado(cooperado.nr_sequencia, 'N'), 1, 255)
                       END nome_cooperado,
                       CASE WHEN conta.nr_seq_segurado IS NOT NULL THEN
                           SUBSTR(pls_obter_dados_segurado(conta.nr_seq_segurado, 'N'), 1, 255)
                       END nome_beneficiario
                  FROM contas conta
                  LEFT JOIN pls_prestador prestador
                    ON prestador.nr_sequencia = conta.nr_seq_prestador_exec
                  LEFT JOIN pls_cooperado cooperado
                    ON (prestador.cd_pessoa_fisica IS NOT NULL
                        AND cooperado.cd_pessoa_fisica = prestador.cd_pessoa_fisica)
                    OR (prestador.cd_cgc IS NOT NULL
                        AND cooperado.cd_cgc = prestador.cd_cgc)
            ), normalizados AS (
                SELECT DISTINCT nr_seq_conta,
                       cd_guia,
                       identidade,
                       LOWER(TRIM(nome_cooperado)) nome_normalizado,
                       TRIM(nome_cooperado) nome_cooperado,
                       nome_beneficiario
                  FROM candidatos
            ), resumo AS (
                SELECT nr_seq_conta,
                       COUNT(DISTINCT identidade) quantidade_identidades,
                       COUNT(DISTINCT CASE WHEN identidade IS NOT NULL
                                           THEN nome_normalizado END) quantidade_nomes
                  FROM normalizados
                 GROUP BY nr_seq_conta
            )
            SELECT conta.nr_sequencia nr_seq_conta,
                   conta.cd_guia,
                   CASE
                       WHEN NVL(resumo.quantidade_identidades, 0) > 1
                         OR NVL(resumo.quantidade_nomes, 0) > 1 THEN 'ambiguous'
                       WHEN NVL(resumo.quantidade_identidades, 0) = 1
                        AND NVL(resumo.quantidade_nomes, 0) = 1 THEN 'identified'
                       ELSE 'not_found'
                   END situacao_cooperado,
                   CASE
                       WHEN resumo.quantidade_identidades = 1
                        AND resumo.quantidade_nomes = 1
                       THEN LOWER(RAWTOHEX(STANDARD_HASH(
                                MAX(normalizados.identidade), 'SHA256'
                            )))
                   END chave_cooperado,
                   CASE
                       WHEN resumo.quantidade_identidades = 1
                        AND resumo.quantidade_nomes = 1
                       THEN MAX(normalizados.nome_cooperado)
                   END nome_cooperado,
                   MAX(normalizados.nome_beneficiario) nome_beneficiario
              FROM contas conta
              LEFT JOIN resumo
                ON resumo.nr_seq_conta = conta.nr_sequencia
              LEFT JOIN normalizados
                ON normalizados.nr_seq_conta = conta.nr_sequencia
             GROUP BY conta.nr_sequencia,
                      conta.cd_guia,
                      resumo.quantidade_identidades,
                      resumo.quantidade_nomes
             ORDER BY conta.nr_sequencia;
    END obter_cooperados;

    PROCEDURE obter_cooperados_por_contas(
        p_nr_seq_contas IN CLOB,
        p_cursor OUT SYS_REFCURSOR
    ) IS
    BEGIN
        obter_cooperados(NULL, p_nr_seq_contas, p_cursor);
    END obter_cooperados_por_contas;

    PROCEDURE obter_cooperados_analise(
        p_nr_seq_analise IN NUMBER,
        p_cursor OUT SYS_REFCURSOR
    ) IS
    BEGIN
        obter_cooperados(p_nr_seq_analise, NULL, p_cursor);
    END obter_cooperados_analise;
END interface_auditoria_prestador_pck;
/
