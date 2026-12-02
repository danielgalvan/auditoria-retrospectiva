CREATE OR REPLACE PACKAGE interface_cadastro_criterio_auditoria_pck AS
    PROCEDURE obter_catalogo (
        p_cd_estabelecimento IN NUMBER,
        p_cursor OUT SYS_REFCURSOR
    );
    PROCEDURE obter_disponiveis (
        p_cd_estabelecimento IN NUMBER,
        p_cursor OUT SYS_REFCURSOR
    );
    PROCEDURE obter_procedimentos (
        p_nr_seq_criterio IN NUMBER,
        p_cursor OUT SYS_REFCURSOR
    );
    PROCEDURE pesquisar_procedimentos (
        p_termo IN VARCHAR2,
        p_cursor OUT SYS_REFCURSOR
    );
    PROCEDURE salvar (
        p_nr_sequencia IN NUMBER,
        p_cd_estabelecimento IN NUMBER,
        p_ds_criterio IN VARCHAR2,
        p_ie_tipo_regra IN VARCHAR2,
        p_dt_inicio_vigencia IN DATE,
        p_dt_fim_vigencia IN DATE,
        p_ie_tipo_valor IN VARCHAR2,
        p_ie_operador IN VARCHAR2,
        p_vl_minimo IN NUMBER,
        p_vl_maximo IN NUMBER,
        p_procedimentos_json IN CLOB,
        p_nm_usuario IN VARCHAR2,
        p_nr_seq_criterio OUT NUMBER,
        p_ie_logica_procedimento IN VARCHAR2 DEFAULT 'O'
    );
    PROCEDURE definir_situacao (
        p_nr_seq_criterio IN NUMBER,
        p_cd_estabelecimento IN NUMBER,
        p_ie_situacao IN VARCHAR2,
        p_nm_usuario IN VARCHAR2
    );
    PROCEDURE obter_alvos_finalizacao (
        p_nr_seq_criterio IN NUMBER,
        p_cd_estabelecimento IN NUMBER,
        p_nr_id_transacao IN NUMBER,
        p_cursor OUT SYS_REFCURSOR
    );
END interface_cadastro_criterio_auditoria_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_cadastro_criterio_auditoria_pck AS
    PROCEDURE obter_catalogo (
        p_cd_estabelecimento IN NUMBER,
        p_cursor OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT criterio.nr_sequencia,
                   criterio.ds_criterio,
                   criterio.ie_tipo_regra,
                   criterio.dt_inicio_vigencia,
                   criterio.dt_fim_vigencia,
                   criterio.ie_tipo_valor,
                   criterio.ie_operador,
                   criterio.ie_logica_procedimento,
                   criterio.vl_minimo,
                   criterio.vl_maximo,
                   criterio.ie_situacao,
                   CASE
                       WHEN TRUNC(SYSDATE) < TRUNC(criterio.dt_inicio_vigencia)
                         OR (criterio.dt_fim_vigencia IS NOT NULL
                             AND TRUNC(SYSDATE) > TRUNC(criterio.dt_fim_vigencia))
                       THEN 'F' ELSE 'V'
                   END ie_vigencia
              FROM interface_criterio_auditoria criterio
             WHERE criterio.cd_estabelecimento = p_cd_estabelecimento
             ORDER BY criterio.ds_criterio, criterio.nr_sequencia;
    END obter_catalogo;

    PROCEDURE obter_disponiveis (
        p_cd_estabelecimento IN NUMBER,
        p_cursor OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT criterio.nr_sequencia,
                   criterio.ds_criterio
              FROM interface_criterio_auditoria criterio
             WHERE criterio.cd_estabelecimento = p_cd_estabelecimento
               AND criterio.ie_situacao = 'A'
               AND TRUNC(SYSDATE) >= TRUNC(criterio.dt_inicio_vigencia)
               AND (criterio.dt_fim_vigencia IS NULL
                    OR TRUNC(SYSDATE) <= TRUNC(criterio.dt_fim_vigencia))
             ORDER BY criterio.ds_criterio, criterio.nr_sequencia;
    END obter_disponiveis;

    PROCEDURE obter_procedimentos (
        p_nr_seq_criterio IN NUMBER,
        p_cursor OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_cursor FOR
            SELECT procedimento.ie_origem_proced,
                   procedimento.cd_procedimento,
                   procedimento.ds_procedimento,
                   SUBSTR(obter_valor_dominio(30, procedimento.ie_origem_proced), 1, 255) ds_origem
              FROM interface_criterio_auditoria_procedimento procedimento
             WHERE procedimento.nr_seq_criterio = p_nr_seq_criterio
             ORDER BY procedimento.ds_procedimento, procedimento.cd_procedimento;
    END obter_procedimentos;

    PROCEDURE pesquisar_procedimentos (
        p_termo IN VARCHAR2,
        p_cursor OUT SYS_REFCURSOR
    ) IS
        v_termo VARCHAR2(255) := TRIM(p_termo);
    BEGIN
        OPEN p_cursor FOR
            SELECT procedimento.ie_origem_proced,
                   procedimento.cd_procedimento,
                   SUBSTR(procedimento.ds_procedimento, 1, 255) ds_procedimento,
                   SUBSTR(obter_valor_dominio(30, procedimento.ie_origem_proced), 1, 255) ds_origem
              FROM procedimento
             WHERE procedimento.ie_situacao = 'A'
               AND (UPPER(procedimento.cd_procedimento) LIKE '%' || UPPER(v_termo) || '%'
                    OR UPPER(procedimento.ds_procedimento) LIKE '%' || UPPER(v_termo) || '%')
             ORDER BY CASE
                          WHEN UPPER(procedimento.cd_procedimento) = UPPER(v_termo) THEN 0
                          WHEN UPPER(procedimento.cd_procedimento) LIKE UPPER(v_termo) || '%' THEN 1
                          ELSE 2
                      END,
                      procedimento.ds_procedimento,
                      procedimento.cd_procedimento
             FETCH FIRST 20 ROWS ONLY;
    END pesquisar_procedimentos;

    PROCEDURE salvar (
        p_nr_sequencia IN NUMBER,
        p_cd_estabelecimento IN NUMBER,
        p_ds_criterio IN VARCHAR2,
        p_ie_tipo_regra IN VARCHAR2,
        p_dt_inicio_vigencia IN DATE,
        p_dt_fim_vigencia IN DATE,
        p_ie_tipo_valor IN VARCHAR2,
        p_ie_operador IN VARCHAR2,
        p_vl_minimo IN NUMBER,
        p_vl_maximo IN NUMBER,
        p_procedimentos_json IN CLOB,
        p_nm_usuario IN VARCHAR2,
        p_nr_seq_criterio OUT NUMBER,
        p_ie_logica_procedimento IN VARCHAR2
    ) IS
        v_tipo_regra VARCHAR2(1) := UPPER(TRIM(p_ie_tipo_regra));
        v_tipo_valor VARCHAR2(1) := UPPER(TRIM(p_ie_tipo_valor));
        v_operador VARCHAR2(2) := UPPER(TRIM(p_ie_operador));
        v_logica_procedimento VARCHAR2(1) := NVL(UPPER(TRIM(p_ie_logica_procedimento)), 'O');
        v_nome VARCHAR2(120) := TRIM(p_ds_criterio);
        v_quantidade_procedimentos NUMBER;
        v_procedimentos_invalidos NUMBER;
    BEGIN
        IF p_cd_estabelecimento IS NULL
           OR v_nome IS NULL
           OR p_dt_inicio_vigencia IS NULL
           OR (p_dt_fim_vigencia IS NOT NULL AND TRUNC(p_dt_fim_vigencia) < TRUNC(p_dt_inicio_vigencia))
           OR v_tipo_regra IS NULL
           OR v_tipo_regra NOT IN ('V', 'P') THEN
            RAISE_APPLICATION_ERROR(-20401, 'Os dados gerais do critério são inválidos.');
        END IF;

        IF v_tipo_regra = 'V' THEN
            IF v_tipo_valor IS NULL
               OR v_tipo_valor NOT IN ('C', 'L')
               OR v_operador IS NULL
               OR v_operador NOT IN ('LT', 'EQ', 'GT', 'BT')
               OR p_vl_minimo IS NULL
               OR (v_operador = 'BT' AND (p_vl_maximo IS NULL OR p_vl_minimo > p_vl_maximo))
               OR (v_operador <> 'BT' AND p_vl_maximo IS NOT NULL)
               OR p_procedimentos_json IS NOT NULL THEN
                RAISE_APPLICATION_ERROR(-20402, 'A regra de faixa de valor está incompleta ou inválida.');
            END IF;
        ELSE
            IF v_tipo_valor IS NOT NULL OR v_operador IS NOT NULL
               OR p_vl_minimo IS NOT NULL OR p_vl_maximo IS NOT NULL
               OR v_logica_procedimento NOT IN ('O', 'E')
               OR p_procedimentos_json IS NULL THEN
                RAISE_APPLICATION_ERROR(-20403, 'Informe ao menos um procedimento e não preencha campos de valor.');
            END IF;

            SELECT COUNT(*)
              INTO v_quantidade_procedimentos
              FROM JSON_TABLE(p_procedimentos_json, '$[*]'
                    COLUMNS (ie_origem_proced VARCHAR2(10) PATH '$.origin',
                             cd_procedimento VARCHAR2(30) PATH '$.code'));
            IF v_quantidade_procedimentos = 0 THEN
                RAISE_APPLICATION_ERROR(-20403, 'Informe ao menos um procedimento.');
            END IF;

            SELECT COUNT(*)
              INTO v_procedimentos_invalidos
              FROM JSON_TABLE(p_procedimentos_json, '$[*]'
                    COLUMNS (ie_origem_proced VARCHAR2(10) PATH '$.origin',
                             cd_procedimento VARCHAR2(30) PATH '$.code')) item
             WHERE item.ie_origem_proced IS NULL
                OR item.cd_procedimento IS NULL
                OR NOT EXISTS (
                    SELECT 1
                      FROM procedimento cadastro
                     WHERE cadastro.ie_situacao = 'A'
                       AND cadastro.ie_origem_proced = item.ie_origem_proced
                       AND cadastro.cd_procedimento = item.cd_procedimento
                );
            IF v_procedimentos_invalidos > 0 THEN
                RAISE_APPLICATION_ERROR(-20404, 'Um ou mais procedimentos não pertencem ao catálogo ativo do Tasy.');
            END IF;
        END IF;

        IF p_nr_sequencia IS NULL THEN
            p_nr_seq_criterio := interface_criterio_auditoria_seq.NEXTVAL;
            INSERT INTO interface_criterio_auditoria (
                nr_sequencia, cd_estabelecimento, ds_criterio, ie_tipo_regra,
                dt_inicio_vigencia, dt_fim_vigencia, ie_tipo_valor, ie_operador,
                ie_logica_procedimento, vl_minimo, vl_maximo, ie_situacao, nm_usuario
            ) VALUES (
                p_nr_seq_criterio, p_cd_estabelecimento, v_nome, v_tipo_regra,
                TRUNC(p_dt_inicio_vigencia), TRUNC(p_dt_fim_vigencia),
                CASE WHEN v_tipo_regra = 'V' THEN v_tipo_valor END,
                CASE WHEN v_tipo_regra = 'V' THEN v_operador END,
                CASE WHEN v_tipo_regra = 'P' THEN v_logica_procedimento END,
                CASE WHEN v_tipo_regra = 'V' THEN p_vl_minimo END,
                CASE WHEN v_tipo_regra = 'V' THEN p_vl_maximo END,
                'A', p_nm_usuario
            );
        ELSE
            UPDATE interface_criterio_auditoria
               SET ds_criterio = v_nome,
                   ie_tipo_regra = v_tipo_regra,
                   dt_inicio_vigencia = TRUNC(p_dt_inicio_vigencia),
                   dt_fim_vigencia = TRUNC(p_dt_fim_vigencia),
                   ie_tipo_valor = CASE WHEN v_tipo_regra = 'V' THEN v_tipo_valor END,
                   ie_operador = CASE WHEN v_tipo_regra = 'V' THEN v_operador END,
                   ie_logica_procedimento = CASE WHEN v_tipo_regra = 'P' THEN v_logica_procedimento END,
                   vl_minimo = CASE WHEN v_tipo_regra = 'V' THEN p_vl_minimo END,
                   vl_maximo = CASE WHEN v_tipo_regra = 'V' THEN p_vl_maximo END,
                   nm_usuario = p_nm_usuario,
                   dt_atualizacao = SYSDATE
             WHERE nr_sequencia = p_nr_sequencia
               AND cd_estabelecimento = p_cd_estabelecimento;
            IF SQL%ROWCOUNT = 0 THEN
                RAISE_APPLICATION_ERROR(-20405, 'Critério não encontrado para o estabelecimento.');
            END IF;
            p_nr_seq_criterio := p_nr_sequencia;
            DELETE FROM interface_criterio_auditoria_procedimento
             WHERE nr_seq_criterio = p_nr_seq_criterio;
        END IF;

        IF v_tipo_regra = 'P' THEN
            INSERT INTO interface_criterio_auditoria_procedimento (
                nr_sequencia, nr_seq_criterio, ie_origem_proced,
                cd_procedimento, ds_procedimento
            )
            SELECT interface_criterio_auditoria_proc_seq.NEXTVAL,
                   p_nr_seq_criterio,
                   item.ie_origem_proced,
                   item.cd_procedimento,
                   SUBSTR(cadastro.ds_procedimento, 1, 255)
              FROM JSON_TABLE(p_procedimentos_json, '$[*]'
                    COLUMNS (ie_origem_proced VARCHAR2(10) PATH '$.origin',
                             cd_procedimento VARCHAR2(30) PATH '$.code')) item
              JOIN procedimento cadastro
                ON cadastro.ie_origem_proced = item.ie_origem_proced
               AND cadastro.cd_procedimento = item.cd_procedimento
               AND cadastro.ie_situacao = 'A';
        END IF;
    END salvar;

    PROCEDURE definir_situacao (
        p_nr_seq_criterio IN NUMBER,
        p_cd_estabelecimento IN NUMBER,
        p_ie_situacao IN VARCHAR2,
        p_nm_usuario IN VARCHAR2
    ) IS
        v_situacao VARCHAR2(1) := UPPER(TRIM(p_ie_situacao));
    BEGIN
        IF v_situacao IS NULL OR v_situacao NOT IN ('A', 'I') THEN
            RAISE_APPLICATION_ERROR(-20406, 'Situação do critério inválida.');
        END IF;
        UPDATE interface_criterio_auditoria
           SET ie_situacao = v_situacao,
               nm_usuario = p_nm_usuario,
               dt_atualizacao = SYSDATE
         WHERE nr_sequencia = p_nr_seq_criterio
           AND cd_estabelecimento = p_cd_estabelecimento;
        IF SQL%ROWCOUNT = 0 THEN
            RAISE_APPLICATION_ERROR(-20405, 'Critério não encontrado para o estabelecimento.');
        END IF;
    END definir_situacao;

    PROCEDURE obter_alvos_finalizacao (
        p_nr_seq_criterio IN NUMBER,
        p_cd_estabelecimento IN NUMBER,
        p_nr_id_transacao IN NUMBER,
        p_cursor OUT SYS_REFCURSOR
    ) IS
        v_criterio NUMBER;
    BEGIN
        SELECT COUNT(*)
          INTO v_criterio
          FROM interface_criterio_auditoria
         WHERE nr_sequencia = p_nr_seq_criterio
           AND cd_estabelecimento = p_cd_estabelecimento
           AND ie_situacao = 'A'
           AND TRUNC(SYSDATE) >= TRUNC(dt_inicio_vigencia)
           AND (dt_fim_vigencia IS NULL OR TRUNC(SYSDATE) <= TRUNC(dt_fim_vigencia));
        IF v_criterio = 0 THEN
            RAISE_APPLICATION_ERROR(-20407, 'O critério está inativo ou fora da vigência.');
        END IF;

        OPEN p_cursor FOR
            WITH analises_transacao AS (
                SELECT DISTINCT analise.nr_sequencia nr_seq_analise
                  FROM pls_analise_conta_temp analise
                 WHERE p_nr_id_transacao IS NOT NULL
                   AND analise.nr_id_transacao = p_nr_id_transacao
                UNION
                SELECT DISTINCT grupo_atual.nr_seq_analise
                  FROM (
                      SELECT grupo_analise.nr_seq_analise,
                             grupo_analise.nr_seq_grupo,
                             grupo_analise.nr_sequencia,
                             grupo_analise.dt_liberacao,
                             ROW_NUMBER() OVER (
                                 PARTITION BY grupo_analise.nr_seq_analise, grupo_analise.nr_seq_grupo
                                 ORDER BY grupo_analise.nr_sequencia DESC
                             ) rn
                        FROM pls_auditoria_conta_grupo grupo_analise
                        JOIN pls_grupo_auditor grupo
                          ON grupo.nr_sequencia = grupo_analise.nr_seq_grupo
                         AND grupo.ie_situacao = 'A'
                         AND grupo.cd_estabelecimento = p_cd_estabelecimento
                        JOIN pls_classif_grupo_auditor classificacao_core
                          ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
                         AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
                         AND classificacao_core.ie_situacao = 'A'
                        JOIN interface_classificacao_grupo_auditor classificacao
                          ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
                         AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
                         AND classificacao.ie_situacao = 'A'
                  ) grupo_atual
                 WHERE p_nr_id_transacao IS NULL
                   AND grupo_atual.rn = 1
                   AND grupo_atual.dt_liberacao IS NULL
            ), dados_analise AS (
                SELECT detalhe.*,
                       ROW_NUMBER() OVER (
                           PARTITION BY detalhe.nr_sequencia
                           ORDER BY detalhe.nr_id_transacao DESC
                       ) rn
                  FROM pls_analise_conta_temp detalhe
                  JOIN analises_transacao analise
                    ON analise.nr_seq_analise = detalhe.nr_sequencia
                 WHERE p_nr_id_transacao IS NULL
                    OR detalhe.nr_id_transacao = p_nr_id_transacao
            ), grupos_tecnicos AS (
                SELECT grupo.nr_sequencia
                  FROM pls_grupo_auditor grupo
                  JOIN pls_classif_grupo_auditor classificacao_core
                    ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
                   AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
                   AND classificacao_core.ie_situacao = 'A'
                  JOIN interface_classificacao_grupo_auditor classificacao
                    ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
                   AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
                   AND classificacao.ie_situacao = 'A'
                 WHERE grupo.ie_situacao = 'A'
                   AND grupo.cd_estabelecimento = p_cd_estabelecimento
            ), grupos_lista_atuais AS (
                SELECT grupo_analise.nr_seq_analise,
                       grupo_analise.nr_seq_grupo,
                       grupo_analise.dt_inicio_analise,
                       ROW_NUMBER() OVER (
                           PARTITION BY grupo_analise.nr_seq_analise, grupo_analise.nr_seq_grupo
                           ORDER BY grupo_analise.nr_sequencia DESC
                       ) rn
                  FROM pls_auditoria_conta_grupo grupo_analise
                  JOIN dados_analise detalhe
                    ON detalhe.nr_sequencia = grupo_analise.nr_seq_analise
                   AND detalhe.nr_seq_grupo_auditor = grupo_analise.nr_seq_grupo
                   AND detalhe.rn = 1
            ), procedimentos_compativeis_distintos AS (
                SELECT DISTINCT conta.nr_seq_analise,
                       selecionado.ie_origem_proced,
                       selecionado.cd_procedimento,
                       selecionado.ds_procedimento
                  FROM analises_transacao analise
                  JOIN pls_conta conta
                    ON conta.nr_seq_analise = analise.nr_seq_analise
                  JOIN pls_conta_proc proc
                    ON proc.nr_seq_conta = conta.nr_sequencia
                  JOIN interface_criterio_auditoria_procedimento selecionado
                    ON selecionado.nr_seq_criterio = p_nr_seq_criterio
                   AND selecionado.ie_origem_proced = proc.ie_origem_proced
                   AND selecionado.cd_procedimento = proc.cd_procedimento
                 WHERE (
                       (SELECT regra.ie_logica_procedimento
                          FROM interface_criterio_auditoria regra
                         WHERE regra.nr_sequencia = p_nr_seq_criterio) = 'O'
                       OR (
                           (SELECT regra.ie_logica_procedimento
                              FROM interface_criterio_auditoria regra
                             WHERE regra.nr_sequencia = p_nr_seq_criterio) = 'E'
                           AND (
                               SELECT COUNT(*)
                                 FROM interface_criterio_auditoria_procedimento requerido
                                WHERE requerido.nr_seq_criterio = p_nr_seq_criterio
                           ) = (
                               SELECT COUNT(DISTINCT correspondencia.nr_sequencia)
                                 FROM analises_transacao analise_correspondencia
                                 JOIN pls_conta conta_correspondencia
                                   ON conta_correspondencia.nr_seq_analise = analise_correspondencia.nr_seq_analise
                                 JOIN pls_conta_proc proc_correspondencia
                                   ON proc_correspondencia.nr_seq_conta = conta_correspondencia.nr_sequencia
                                 JOIN interface_criterio_auditoria_procedimento correspondencia
                                   ON correspondencia.nr_seq_criterio = p_nr_seq_criterio
                                  AND correspondencia.ie_origem_proced = proc_correspondencia.ie_origem_proced
                                  AND correspondencia.cd_procedimento = proc_correspondencia.cd_procedimento
                                WHERE analise_correspondencia.nr_seq_analise = analise.nr_seq_analise
                           )
                       )
                 )
            ), procedimentos_compativeis AS (
                SELECT procedimento.nr_seq_analise,
                       procedimento.ie_origem_proced,
                       procedimento.cd_procedimento,
                       procedimento.ds_procedimento,
                       ROW_NUMBER() OVER (
                           PARTITION BY procedimento.nr_seq_analise
                           ORDER BY procedimento.ds_procedimento,
                                    procedimento.cd_procedimento,
                                    procedimento.ie_origem_proced
                       ) rn,
                       COUNT(*) OVER (
                           PARTITION BY procedimento.nr_seq_analise
                       ) qt_procedimentos
                  FROM procedimentos_compativeis_distintos procedimento
            ), analises_compativeis AS (
                SELECT DISTINCT analise.nr_seq_analise,
                       criterio.ie_tipo_regra,
                       criterio.ie_tipo_valor,
                       CASE WHEN criterio.ie_tipo_regra = 'V' THEN
                           CASE criterio.ie_tipo_valor
                               WHEN 'C' THEN detalhe.vl_acatado
                               WHEN 'L' THEN detalhe.vl_liberado
                           END
                       END vl_criterio,
                       CASE WHEN criterio.ie_tipo_regra = 'P' THEN
                           procedimento.cd_procedimento || ' - ' || procedimento.ds_procedimento
                       END ds_procedimento,
                       procedimento.qt_procedimentos,
                       CASE
                           WHEN detalhe.nr_sequencia IS NULL THEN '—'
                           WHEN grupo_lista.nr_seq_grupo IN (SELECT nr_sequencia FROM grupos_tecnicos)
                               THEN SUBSTR(obter_valor_dominio(3783, detalhe.ie_status), 1, 255)
                           WHEN EXISTS (
                               SELECT 1
                                 FROM pls_auditoria_conta_grupo grupo_finalizado
                                WHERE grupo_finalizado.nr_seq_analise = analise.nr_seq_analise
                                  AND grupo_finalizado.nr_seq_grupo IN (SELECT nr_sequencia FROM grupos_tecnicos)
                                  AND grupo_finalizado.dt_liberacao IS NOT NULL
                           ) THEN 'Auditoria técnica finalizada'
                           ELSE 'Em etapa anterior à auditoria técnica'
                       END status,
                       detalhe.dt_analise dt_recebimento,
                       grupo_lista.dt_inicio_analise dt_inicio,
                       analise_tasy.dt_liberacao_analise dt_liberacao,
                       detalhe.dt_prazo_analise dt_prazo,
                       detalhe.ds_vl_apresentado vl_apresentado,
                       detalhe.vl_acatado vl_calculado,
                       detalhe.vl_recursado vl_glosa,
                       detalhe.vl_liberado
                  FROM analises_transacao analise
                  JOIN interface_criterio_auditoria criterio
                    ON criterio.nr_sequencia = p_nr_seq_criterio
                   AND criterio.cd_estabelecimento = p_cd_estabelecimento
                  LEFT JOIN procedimentos_compativeis procedimento
                    ON procedimento.nr_seq_analise = analise.nr_seq_analise
                   AND procedimento.rn = 1
                  LEFT JOIN dados_analise detalhe
                    ON detalhe.nr_sequencia = analise.nr_seq_analise
                   AND detalhe.rn = 1
                  LEFT JOIN grupos_lista_atuais grupo_lista
                    ON grupo_lista.nr_seq_analise = analise.nr_seq_analise
                   AND grupo_lista.nr_seq_grupo = detalhe.nr_seq_grupo_auditor
                   AND grupo_lista.rn = 1
                  LEFT JOIN pls_analise_conta analise_tasy
                    ON analise_tasy.nr_sequencia = analise.nr_seq_analise
                 WHERE (
                         criterio.ie_tipo_regra = 'V'
                         AND CASE criterio.ie_tipo_valor
                                 WHEN 'C' THEN detalhe.vl_acatado
                                 WHEN 'L' THEN detalhe.vl_liberado
                             END IS NOT NULL
                         AND (
                             (criterio.ie_operador = 'LT'
                              AND CASE criterio.ie_tipo_valor WHEN 'C' THEN detalhe.vl_acatado WHEN 'L' THEN detalhe.vl_liberado END < criterio.vl_minimo)
                             OR (criterio.ie_operador = 'EQ'
                                 AND CASE criterio.ie_tipo_valor WHEN 'C' THEN detalhe.vl_acatado WHEN 'L' THEN detalhe.vl_liberado END = criterio.vl_minimo)
                             OR (criterio.ie_operador = 'GT'
                                 AND CASE criterio.ie_tipo_valor WHEN 'C' THEN detalhe.vl_acatado WHEN 'L' THEN detalhe.vl_liberado END > criterio.vl_minimo)
                             OR (criterio.ie_operador = 'BT'
                                 AND CASE criterio.ie_tipo_valor WHEN 'C' THEN detalhe.vl_acatado WHEN 'L' THEN detalhe.vl_liberado END BETWEEN criterio.vl_minimo AND criterio.vl_maximo)
                         )
                       )
                    OR (
                         criterio.ie_tipo_regra = 'P'
                         AND procedimento.nr_seq_analise IS NOT NULL
                       )
            ), grupos_atuais AS (
                SELECT grupo_analise.*,
                       ROW_NUMBER() OVER (
                           PARTITION BY grupo_analise.nr_seq_analise, grupo_analise.nr_seq_grupo
                           ORDER BY grupo_analise.nr_sequencia DESC
                       ) rn
                  FROM pls_auditoria_conta_grupo grupo_analise
                  JOIN analises_compativeis analise
                    ON analise.nr_seq_analise = grupo_analise.nr_seq_analise
            )
            SELECT analise.nr_seq_analise,
                   grupo_atual.nr_seq_grupo,
                   grupo.nm_grupo_auditor,
                   papel.ie_papel,
                   grupo_atual.nr_sequencia nr_seq_aud_conta_grupo,
                   grupo_atual.dt_inicio_analise,
                   analise.ie_tipo_regra,
                   analise.ie_tipo_valor,
                   analise.vl_criterio,
                   analise.ds_procedimento,
                   analise.qt_procedimentos,
                   analise.status,
                   analise.dt_recebimento,
                   analise.dt_inicio,
                   analise.dt_liberacao,
                   analise.dt_prazo,
                   analise.vl_apresentado,
                   analise.vl_calculado,
                   analise.vl_glosa,
                   analise.vl_liberado
              FROM analises_compativeis analise
              JOIN grupos_atuais grupo_atual
                ON grupo_atual.nr_seq_analise = analise.nr_seq_analise
               AND grupo_atual.rn = 1
               AND grupo_atual.dt_liberacao IS NULL
              JOIN pls_grupo_auditor grupo
                ON grupo.nr_sequencia = grupo_atual.nr_seq_grupo
              JOIN pls_classif_grupo_auditor classificacao_core
                ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
               AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
               AND classificacao_core.ie_situacao = 'A'
              JOIN interface_classificacao_grupo_auditor classificacao
                ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
               AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
               AND classificacao.ie_situacao = 'A'
              LEFT JOIN interface_grupo_auditor_config papel
                ON papel.cd_estabelecimento = grupo.cd_estabelecimento
               AND papel.nr_seq_classificacao = grupo.nr_seq_classificacao
               AND papel.nr_seq_grupo_auditor = grupo.nr_sequencia
               AND papel.ie_situacao = 'A'
             WHERE grupo.ie_situacao = 'A'
               AND grupo.cd_estabelecimento = p_cd_estabelecimento
             ORDER BY analise.nr_seq_analise, grupo_atual.nr_sequencia;
    END obter_alvos_finalizacao;
END interface_cadastro_criterio_auditoria_pck;
/
