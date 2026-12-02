/* Define os alvos de processamento em lote da Segunda Consulta. */
CREATE OR REPLACE PACKAGE interface_aud_seg_cons_lote_pck AS
    PROCEDURE registrar_lote(p_dados IN CLOB);
    PROCEDURE marcar_executando(
        p_id_operacao IN VARCHAR2,
        p_nr_seq_analise IN NUMBER,
        p_aceito OUT VARCHAR2
    );
    PROCEDURE finalizar_analise_lote(
        p_id_operacao IN VARCHAR2,
        p_nr_seq_analise IN NUMBER,
        p_status IN VARCHAR2,
        p_guias_tentadas IN NUMBER,
        p_guias_sucesso IN NUMBER,
        p_itens_processados IN NUMBER,
        p_resultado_json IN CLOB,
        p_mensagem IN VARCHAR2
    );
    PROCEDURE obter_lote(
        p_id_operacao IN VARCHAR2,
        p_conexao IN VARCHAR2,
        p_usuario IN VARCHAR2,
        p_estabelecimento IN NUMBER,
        p_cursor OUT SYS_REFCURSOR
    );
    PROCEDURE selecionar_guias(
        p_dados IN CLOB,
        p_escopo IN VARCHAR2,
        p_cursor OUT SYS_REFCURSOR
    );

    PROCEDURE executar_analise(
        p_id_operacao IN VARCHAR2,
        p_nr_seq_analise IN NUMBER,
        p_nr_seq_grupo IN NUMBER,
        p_cd_estabelecimento IN NUMBER,
        p_nm_usuario IN VARCHAR2,
        p_decisao IN VARCHAR2,
        p_guias IN CLOB,
        p_nr_id_transacao IN OUT NUMBER,
        p_status OUT VARCHAR2,
        p_mensagem OUT VARCHAR2,
        p_guias_tentadas OUT NUMBER,
        p_guias_sucesso OUT NUMBER,
        p_itens_processados OUT NUMBER,
        p_falhas OUT CLOB
    );
END interface_aud_seg_cons_lote_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_aud_seg_cons_lote_pck AS
    c_mensagem_interrompido CONSTANT VARCHAR2(1000) :=
        'O processamento foi interrompido antes da conclusão. Confira as guias já processadas antes de iniciar outro lote.';

    PROCEDURE limpar_expirados IS
    BEGIN
        UPDATE interface_aud_seg_cons_lote
           SET ie_status = 'failed',
               ds_erro = c_mensagem_interrompido,
               dt_atualizacao = SYSTIMESTAMP,
               dt_finalizacao = SYSTIMESTAMP
         WHERE ie_status IN ('queued', 'running')
           AND dt_atualizacao < SYSTIMESTAMP - INTERVAL '12' HOUR;
    END limpar_expirados;

    PROCEDURE registrar_lote(p_dados IN CLOB) IS
        v_decisao VARCHAR2(10);
        v_escopo VARCHAR2(20);
    BEGIN
        v_decisao := LOWER(TRIM(JSON_VALUE(p_dados, '$.decision')));
        v_escopo := LOWER(TRIM(JSON_VALUE(p_dados, '$.scope')));
        IF v_decisao NOT IN ('glosar', 'liberar')
           OR v_escopo NOT IN ('selected', 'unselected') THEN
            RAISE_APPLICATION_ERROR(-20510, 'Decisão ou conjunto inválido para o lote da Segunda Consulta.');
        END IF;

        limpar_expirados;
        DELETE FROM interface_aud_seg_cons_lote lote
         WHERE lote.ie_status IN ('completed', 'failed', 'skipped')
           AND lote.dt_atualizacao < SYSTIMESTAMP - INTERVAL '1' DAY
           AND NOT EXISTS (
               SELECT 1
                 FROM interface_aud_seg_cons_lote ativo
                WHERE ativo.nr_id_operacao = lote.nr_id_operacao
                  AND ativo.ie_status IN ('queued', 'running')
           );

        FOR analise IN (
            SELECT dados.nr_seq_analise,
                   dados.qt_guias,
                   UPPER(NVL(dados.ie_elegivel, 'N')) ie_elegivel,
                   LOWER(NVL(dados.ie_status_inicial, 'failed')) ie_status_inicial,
                   dados.ds_motivo
              FROM JSON_TABLE(
                       p_dados,
                       '$.analyses[*]' COLUMNS (
                           nr_seq_analise NUMBER PATH '$.number',
                           qt_guias NUMBER PATH '$.guideCount',
                           ie_elegivel VARCHAR2(1) PATH '$.eligible',
                           ie_status_inicial VARCHAR2(12) PATH '$.status',
                           ds_motivo VARCHAR2(1000) PATH '$.reason'
                       )
                   ) dados
        ) LOOP
            INSERT INTO interface_aud_seg_cons_lote (
                nr_id_operacao,
                nm_conexao,
                cd_estabelecimento,
                nm_usuario,
                nr_seq_analise,
                ie_decisao,
                ie_escopo,
                ie_status,
                qt_guias_total,
                ds_resultado_json,
                ds_erro
            ) VALUES (
                JSON_VALUE(p_dados, '$.batchId'),
                UPPER(JSON_VALUE(p_dados, '$.connectionName')),
                TO_NUMBER(JSON_VALUE(p_dados, '$.establishment')),
                UPPER(JSON_VALUE(p_dados, '$.username')),
                analise.nr_seq_analise,
                CASE v_decisao WHEN 'glosar' THEN 'G' ELSE 'L' END,
                CASE v_escopo WHEN 'selected' THEN 'S' ELSE 'N' END,
                CASE
                    WHEN analise.ie_elegivel = 'S' THEN 'queued'
                    WHEN analise.ie_status_inicial IN ('skipped', 'failed')
                    THEN analise.ie_status_inicial
                    ELSE 'failed'
                END,
                GREATEST(NVL(analise.qt_guias, 0), 0),
                CASE
                    WHEN analise.ie_elegivel = 'S' THEN NULL
                    ELSE JSON_OBJECT(
                        'analysisNumber' VALUE analise.nr_seq_analise,
                        'status' VALUE CASE
                            WHEN analise.ie_status_inicial = 'skipped' THEN 'skipped'
                            ELSE 'failed'
                        END,
                        'reason' VALUE analise.ds_motivo,
                        'processedGuides' VALUE 0,
                        'processedItems' VALUE 0
                        RETURNING CLOB
                    )
                END,
                CASE
                    WHEN analise.ie_elegivel = 'S' THEN NULL
                    ELSE SUBSTR(analise.ds_motivo, 1, 1000)
                END
            );
        END LOOP;
        COMMIT;
    EXCEPTION
        WHEN DUP_VAL_ON_INDEX THEN
            ROLLBACK;
            RAISE_APPLICATION_ERROR(-20509, 'Já existe um lote em andamento para uma ou mais análises selecionadas.');
        WHEN OTHERS THEN
            ROLLBACK;
            RAISE;
    END registrar_lote;

    PROCEDURE marcar_executando(
        p_id_operacao IN VARCHAR2,
        p_nr_seq_analise IN NUMBER,
        p_aceito OUT VARCHAR2
    ) IS
    BEGIN
        limpar_expirados;
        UPDATE interface_aud_seg_cons_lote
           SET ie_status = 'running',
               dt_atualizacao = SYSTIMESTAMP
         WHERE nr_id_operacao = p_id_operacao
           AND nr_seq_analise = p_nr_seq_analise
           AND ie_status = 'queued';
        p_aceito := CASE WHEN SQL%ROWCOUNT = 1 THEN 'S' ELSE 'N' END;
        COMMIT;
    EXCEPTION
        WHEN OTHERS THEN
            ROLLBACK;
            RAISE;
    END marcar_executando;

    PROCEDURE finalizar_analise_lote(
        p_id_operacao IN VARCHAR2,
        p_nr_seq_analise IN NUMBER,
        p_status IN VARCHAR2,
        p_guias_tentadas IN NUMBER,
        p_guias_sucesso IN NUMBER,
        p_itens_processados IN NUMBER,
        p_resultado_json IN CLOB,
        p_mensagem IN VARCHAR2
    ) IS
        v_status VARCHAR2(12) := LOWER(TRIM(p_status));
        v_mensagem VARCHAR2(1000) := SUBSTR(TRIM(p_mensagem), 1, 1000);
    BEGIN
        IF v_status = 'succeeded' THEN
            v_status := 'completed';
        ELSIF v_status NOT IN ('completed', 'failed', 'skipped') THEN
            v_status := 'failed';
            v_mensagem := NVL(v_mensagem, 'Resultado final inválido do processamento.');
        END IF;

        UPDATE interface_aud_seg_cons_lote
           SET ie_status = v_status,
               qt_guias_processadas = GREATEST(NVL(p_guias_tentadas, 0), 0),
               qt_guias_sucesso = GREATEST(NVL(p_guias_sucesso, 0), 0),
               qt_itens_processados = GREATEST(NVL(p_itens_processados, 0), 0),
               ds_resultado_json = p_resultado_json,
               ds_erro = v_mensagem,
               dt_atualizacao = SYSTIMESTAMP,
               dt_finalizacao = SYSTIMESTAMP
         WHERE nr_id_operacao = p_id_operacao
           AND nr_seq_analise = p_nr_seq_analise
           AND ie_status IN ('queued', 'running');
        COMMIT;
    EXCEPTION
        WHEN OTHERS THEN
            ROLLBACK;
            RAISE;
    END finalizar_analise_lote;

    PROCEDURE obter_lote(
        p_id_operacao IN VARCHAR2,
        p_conexao IN VARCHAR2,
        p_usuario IN VARCHAR2,
        p_estabelecimento IN NUMBER,
        p_cursor OUT SYS_REFCURSOR
    ) IS
    BEGIN
        limpar_expirados;
        COMMIT;
        OPEN p_cursor FOR
            SELECT nr_seq_analise,
                   ie_escopo,
                   ie_decisao,
                   ie_status,
                   qt_guias_total,
                   qt_guias_processadas,
                   qt_guias_sucesso,
                   qt_itens_processados,
                   ds_resultado_json,
                   ds_erro,
                   dt_criacao,
                   dt_atualizacao
              FROM interface_aud_seg_cons_lote
             WHERE nr_id_operacao = p_id_operacao
               AND UPPER(nm_conexao) = UPPER(p_conexao)
               AND UPPER(nm_usuario) = UPPER(p_usuario)
               AND cd_estabelecimento = p_estabelecimento
             ORDER BY nr_seq_analise;
    EXCEPTION
        WHEN OTHERS THEN
            ROLLBACK;
            RAISE;
    END obter_lote;

    FUNCTION escapar_json(p_valor IN VARCHAR2) RETURN VARCHAR2 IS
        v_valor VARCHAR2(32767) := NVL(p_valor, '');
    BEGIN
        v_valor := REPLACE(v_valor, '\', '\\');
        v_valor := REPLACE(v_valor, '"', '\"');
        v_valor := REPLACE(v_valor, CHR(8), '\b');
        v_valor := REPLACE(v_valor, CHR(9), '\t');
        v_valor := REPLACE(v_valor, CHR(10), '\n');
        v_valor := REPLACE(v_valor, CHR(12), '\f');
        v_valor := REPLACE(v_valor, CHR(13), '\r');
        RETURN v_valor;
    END escapar_json;

    PROCEDURE atualizar_progresso(
        p_id_operacao IN VARCHAR2,
        p_nr_seq_analise IN NUMBER,
        p_guias_tentadas IN NUMBER,
        p_guias_sucesso IN NUMBER,
        p_itens_processados IN NUMBER,
        p_falhas_json IN CLOB
    ) IS
    BEGIN
        UPDATE interface_aud_seg_cons_lote
           SET qt_guias_processadas = p_guias_tentadas,
               qt_guias_sucesso = p_guias_sucesso,
               qt_itens_processados = p_itens_processados,
               ds_resultado_json =
                   '{"failures":' || p_falhas_json ||
                   ',"attemptedGuides":' || TO_CHAR(p_guias_tentadas) ||
                   ',"processedGuides":' || TO_CHAR(p_guias_sucesso) ||
                   ',"processedItems":' || TO_CHAR(p_itens_processados) || '}',
               dt_atualizacao = SYSTIMESTAMP
         WHERE nr_id_operacao = p_id_operacao
           AND nr_seq_analise = p_nr_seq_analise
           AND ie_status = 'running';
        COMMIT;
    END atualizar_progresso;

    PROCEDURE selecionar_guias(
        p_dados IN CLOB,
        p_escopo IN VARCHAR2,
        p_cursor OUT SYS_REFCURSOR
    ) IS
        v_escopo VARCHAR2(20) := LOWER(TRIM(p_escopo));
    BEGIN
        IF v_escopo NOT IN ('selected', 'unselected') THEN
            RAISE_APPLICATION_ERROR(-20504, 'Conjunto inválido para a decisão em lote.');
        END IF;

        OPEN p_cursor FOR
            WITH selecionadas AS (
                SELECT guia.nr_seq_analise,
                       guia.ordem_guia,
                       guia.nr_seq_guia,
                       guia.chave_fallback,
                       CASE
                           WHEN guia.nr_seq_guia IS NOT NULL
                           THEN 'G:' || TO_CHAR(guia.nr_seq_guia)
                           WHEN guia.chave_fallback IS NOT NULL
                           THEN 'F:' || guia.chave_fallback
                       END identidade_guia
                  FROM JSON_TABLE(
                       p_dados,
                       '$.analises[*]' COLUMNS (
                           nr_seq_analise NUMBER PATH '$.numero',
                           NESTED PATH '$.selecionadas[*]' COLUMNS (
                               ordem_guia FOR ORDINALITY,
                               nr_seq_guia NUMBER PATH '$.sequencia' NULL ON ERROR,
                               chave_fallback VARCHAR2(4000) PATH '$.chaveAlternativa'
                           )
                       )
                  ) guia
            ), nao_selecionadas AS (
                SELECT guia.nr_seq_analise,
                       guia.ordem_guia,
                       guia.nr_seq_guia,
                       guia.chave_fallback,
                       CASE
                           WHEN guia.nr_seq_guia IS NOT NULL
                           THEN 'G:' || TO_CHAR(guia.nr_seq_guia)
                           WHEN guia.chave_fallback IS NOT NULL
                           THEN 'F:' || guia.chave_fallback
                       END identidade_guia
                  FROM JSON_TABLE(
                       p_dados,
                       '$.analises[*]' COLUMNS (
                           nr_seq_analise NUMBER PATH '$.numero',
                           NESTED PATH '$.naoSelecionadas[*]' COLUMNS (
                               ordem_guia FOR ORDINALITY,
                               nr_seq_guia NUMBER PATH '$.sequencia' NULL ON ERROR,
                               chave_fallback VARCHAR2(4000) PATH '$.chaveAlternativa'
                           )
                       )
                  ) guia
            ), alvos AS (
                SELECT nr_seq_analise, ordem_guia, nr_seq_guia,
                       chave_fallback, identidade_guia
                  FROM selecionadas
                 WHERE v_escopo = 'selected'
                UNION ALL
                SELECT nr_seq_analise, ordem_guia, nr_seq_guia,
                       chave_fallback, identidade_guia
                  FROM nao_selecionadas
                 WHERE v_escopo = 'unselected'
            ), identidades_selecionadas AS (
                SELECT DISTINCT identidade_guia
                  FROM selecionadas
                 WHERE identidade_guia IS NOT NULL
            ), deduplicados AS (
                SELECT alvo.*,
                       ROW_NUMBER() OVER (
                           PARTITION BY alvo.nr_seq_analise,
                               NVL(alvo.identidade_guia,
                                   'U:' || TO_CHAR(alvo.ordem_guia))
                           ORDER BY alvo.ordem_guia
                       ) ordem_unica
                  FROM alvos alvo
            )
            SELECT alvo.nr_seq_analise,
                   alvo.ordem_guia,
                   alvo.nr_seq_guia,
                   alvo.chave_fallback
              FROM deduplicados alvo
             WHERE alvo.ordem_unica = 1
               AND (v_escopo = 'selected'
                    OR alvo.identidade_guia IS NULL
                    OR NOT EXISTS (
                        SELECT 1
                          FROM identidades_selecionadas selecionada
                         WHERE selecionada.identidade_guia = alvo.identidade_guia
                    ))
             ORDER BY alvo.nr_seq_analise, alvo.ordem_guia;
    END selecionar_guias;

    PROCEDURE executar_analise(
        p_id_operacao IN VARCHAR2,
        p_nr_seq_analise IN NUMBER,
        p_nr_seq_grupo IN NUMBER,
        p_cd_estabelecimento IN NUMBER,
        p_nm_usuario IN VARCHAR2,
        p_decisao IN VARCHAR2,
        p_guias IN CLOB,
        p_nr_id_transacao IN OUT NUMBER,
        p_status OUT VARCHAR2,
        p_mensagem OUT VARCHAR2,
        p_guias_tentadas OUT NUMBER,
        p_guias_sucesso OUT NUMBER,
        p_itens_processados OUT NUMBER,
        p_falhas OUT CLOB
    ) IS
        v_decisao VARCHAR2(10) := LOWER(TRIM(p_decisao));
        v_operacao VARCHAR2(1);
        v_origem VARCHAR2(1);
        v_nr_motivo NUMBER;
        v_itens_guia NUMBER;
        v_mensagem_final VARCHAR2(4000);
        v_erro VARCHAR2(4000);
        v_falhas_itens CLOB;
        v_falhas_json CLOB;
        v_quantidade_falhas NUMBER := 0;

        PROCEDURE registrar_falha(
            p_guia IN VARCHAR2,
            p_motivo IN VARCHAR2
        ) IS
        BEGIN
            IF v_quantidade_falhas > 0 THEN
                v_falhas_itens := v_falhas_itens || ',';
            END IF;
            v_falhas_itens := v_falhas_itens ||
                '{"guideNumber":"' || escapar_json(p_guia) ||
                '","reason":"' || escapar_json(p_motivo) || '"}';
            v_quantidade_falhas := v_quantidade_falhas + 1;
        END registrar_falha;
    BEGIN
        p_status := 'FAILED';
        p_mensagem := NULL;
        p_guias_tentadas := 0;
        p_guias_sucesso := 0;
        p_itens_processados := 0;
        p_falhas := '[]';

        IF v_decisao = 'glosar' THEN
            v_operacao := 'G';
        ELSIF v_decisao = 'liberar' THEN
            v_operacao := 'L';
        ELSE
            RAISE_APPLICATION_ERROR(-20505, 'Decisão inválida para o lote da Segunda Consulta.');
        END IF;

        v_nr_motivo := interface_aud_seg_cons_mot_pck.obter_motivo(
            v_operacao, p_cd_estabelecimento
        );
        IF v_nr_motivo IS NULL THEN
            RAISE_APPLICATION_ERROR(-20508, 'Não há motivo padrão configurado para a decisão.');
        END IF;
        IF interface_auditoria_acesso_pck.auditor_ativo_grupo_seg_consulta(
            p_nr_seq_analise,
            p_nr_seq_grupo,
            p_nm_usuario
        ) <> 'S' THEN
            RAISE_APPLICATION_ERROR(-20511, 'O usuário não é auditor ativo do grupo atual de Segunda Consulta.');
        END IF;
        interface_auditoria_itens_pck.possui_origem(
            p_nr_seq_analise, v_origem
        );
        IF v_origem <> 'S' THEN
            RAISE_APPLICATION_ERROR(-20506, 'Os itens da conta não estão disponíveis para esta análise. Nenhum item foi alterado.');
        END IF;

        IF p_nr_id_transacao IS NULL OR p_nr_id_transacao <= 0 THEN
            interface_auditoria_itens_pck.ativar(
                p_nr_seq_analise,
                p_nm_usuario,
                p_nr_id_transacao
            );
        END IF;

        FOR guia IN (
            SELECT dados.nr_seq_guia,
                   dados.cd_guia
              FROM JSON_TABLE(
                       p_guias,
                       '$[*]' COLUMNS (
                           nr_seq_guia NUMBER PATH '$.guideSequence' NULL ON ERROR,
                           cd_guia VARCHAR2(100) PATH '$.guideNumber'
                       )
                   ) dados
        ) LOOP
            p_guias_tentadas := p_guias_tentadas + 1;
            SAVEPOINT inicio_guia_seg_consulta;
            BEGIN
                IF guia.nr_seq_guia IS NULL THEN
                    RAISE_APPLICATION_ERROR(
                        -20507,
                        'A guia não possui sequência Tasy para aplicar a decisão.'
                    );
                END IF;

                interface_auditoria_glosas_pck.aplicar_decisao_segunda_consulta_guia(
                    p_nr_seq_analise,
                    p_nr_id_transacao,
                    guia.nr_seq_guia,
                    v_operacao,
                    p_nr_seq_grupo,
                    p_cd_estabelecimento,
                    UPPER(TRIM(p_nm_usuario)),
                    NULL,
                    v_itens_guia
                );
                interface_aud_seg_cons_dec_pck.salvar_decisao(
                    p_nr_seq_analise,
                    guia.nr_seq_guia,
                    v_decisao,
                    NULL,
                    p_nm_usuario
                );
                p_guias_sucesso := p_guias_sucesso + 1;
                p_itens_processados := p_itens_processados + NVL(v_itens_guia, 0);
                COMMIT;
            EXCEPTION
                WHEN OTHERS THEN
                    BEGIN
                        ROLLBACK TO inicio_guia_seg_consulta;
                    EXCEPTION
                        WHEN OTHERS THEN NULL;
                    END;
                    v_erro := SUBSTR(REPLACE(SQLERRM, CHR(10), ' '), 1, 4000);
                    registrar_falha(
                        NVL(TO_CHAR(guia.cd_guia), NVL(TO_CHAR(guia.nr_seq_guia), '—')),
                        v_erro
                    );
            END;

            v_falhas_json := '[' || v_falhas_itens || ']';
            atualizar_progresso(
                p_id_operacao,
                p_nr_seq_analise,
                p_guias_tentadas,
                p_guias_sucesso,
                p_itens_processados,
                v_falhas_json
            );
        END LOOP;

        p_falhas := '[' || v_falhas_itens || ']';
        IF p_guias_tentadas = 0 THEN
            p_mensagem := 'Nenhuma guia pendente foi informada para processamento.';
        ELSIF v_quantidade_falhas > 0 THEN
            p_mensagem := 'Uma ou mais guias não puderam ser processadas; o grupo não foi finalizado.';
        ELSE
            BEGIN
                interface_auditoria_acoes_pck.finalizar(
                    p_nr_seq_analise,
                    p_nr_seq_grupo,
                    p_nm_usuario,
                    p_cd_estabelecimento,
                    v_mensagem_final,
                    'N'
                );
                COMMIT;
                p_status := 'SUCCEEDED';
                p_mensagem := NULL;
            EXCEPTION
                WHEN OTHERS THEN
                    ROLLBACK;
                    p_mensagem :=
                        'A decisão foi aplicada aos itens, mas o grupo não foi finalizado: ' ||
                        SUBSTR(REPLACE(SQLERRM, CHR(10), ' '), 1, 3500);
            END;
        END IF;

        IF p_status <> 'SUCCEEDED' THEN
            p_status := 'FAILED';
        END IF;
    EXCEPTION
        WHEN OTHERS THEN
            ROLLBACK;
            p_status := 'FAILED';
            p_mensagem := SUBSTR(REPLACE(SQLERRM, CHR(10), ' '), 1, 4000);
            p_falhas := '[' || v_falhas_itens || ']';
    END executar_analise;
END interface_aud_seg_cons_lote_pck;
/
