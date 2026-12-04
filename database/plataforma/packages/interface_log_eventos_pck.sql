/* Grava, consulta e expurga eventos da interface de auditoria. */
CREATE OR REPLACE PACKAGE interface_log_eventos_pck AS
    PROCEDURE registrar_evento (
        id_operacao_p         IN VARCHAR2,
        ie_categoria_p        IN VARCHAR2,
        ds_acao_p             IN VARCHAR2,
        ie_resultado_p        IN VARCHAR2,
        nm_usuario_p          IN VARCHAR2,
        cd_perfil_p           IN NUMBER,
        cd_estabelecimento_p  IN NUMBER,
        ds_ambiente_p         IN VARCHAR2,
        ie_origem_p           IN VARCHAR2,
        ie_tipo_recurso_p     IN VARCHAR2,
        ds_id_recurso_p       IN VARCHAR2,
        ie_metodo_http_p      IN VARCHAR2,
        ds_endpoint_p         IN VARCHAR2,
        cd_status_http_p      IN NUMBER,
        nr_duracao_ms_p       IN NUMBER,
        nr_resultados_p       IN NUMBER,
        ds_codigo_erro_p      IN VARCHAR2,
        ds_etapa_erro_p       IN VARCHAR2,
        ds_resumo_erro_p      IN VARCHAR2,
        ds_detalhe_p          IN CLOB,
        nr_sequencia_p        OUT NUMBER
    );

    PROCEDURE consultar_eventos (
        dt_inicio_p           IN TIMESTAMP WITH TIME ZONE,
        dt_fim_p              IN TIMESTAMP WITH TIME ZONE,
        nm_usuario_p          IN VARCHAR2,
        cd_perfil_p           IN NUMBER,
        cd_estabelecimento_p  IN NUMBER,
        ds_ambiente_p         IN VARCHAR2,
        ie_categoria_p        IN VARCHAR2,
        ds_acao_p             IN VARCHAR2,
        ie_resultado_p        IN VARCHAR2,
        ie_tipo_recurso_p     IN VARCHAR2,
        ds_id_recurso_p       IN VARCHAR2,
        id_operacao_p         IN VARCHAR2,
        offset_p              IN NUMBER,
        limite_p              IN NUMBER,
        total_p               OUT NUMBER,
        eventos_p             OUT SYS_REFCURSOR
    );

    PROCEDURE expurgar_eventos (
        dias_acesso_p          IN NUMBER,
        dias_diagnostico_p     IN NUMBER,
        dias_desempenho_p      IN NUMBER,
        tamanho_lote_p         IN NUMBER,
        total_excluido_p       OUT NUMBER
    );
END interface_log_eventos_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_log_eventos_pck AS
    PROCEDURE registrar_evento (
        id_operacao_p         IN VARCHAR2,
        ie_categoria_p        IN VARCHAR2,
        ds_acao_p             IN VARCHAR2,
        ie_resultado_p        IN VARCHAR2,
        nm_usuario_p          IN VARCHAR2,
        cd_perfil_p           IN NUMBER,
        cd_estabelecimento_p  IN NUMBER,
        ds_ambiente_p         IN VARCHAR2,
        ie_origem_p           IN VARCHAR2,
        ie_tipo_recurso_p     IN VARCHAR2,
        ds_id_recurso_p       IN VARCHAR2,
        ie_metodo_http_p      IN VARCHAR2,
        ds_endpoint_p         IN VARCHAR2,
        cd_status_http_p      IN NUMBER,
        nr_duracao_ms_p       IN NUMBER,
        nr_resultados_p       IN NUMBER,
        ds_codigo_erro_p      IN VARCHAR2,
        ds_etapa_erro_p       IN VARCHAR2,
        ds_resumo_erro_p      IN VARCHAR2,
        ds_detalhe_p          IN CLOB,
        nr_sequencia_p        OUT NUMBER
    ) IS
        v_categoria VARCHAR2(20) := UPPER(TRIM(ie_categoria_p));
        v_resultado VARCHAR2(12) := UPPER(TRIM(ie_resultado_p));
        v_origem VARCHAR2(20) := UPPER(TRIM(ie_origem_p));
    BEGIN
        IF id_operacao_p IS NULL OR NOT REGEXP_LIKE(
            id_operacao_p,
            '^[A-Fa-f0-9]{8}-[A-Fa-f0-9]{4}-[A-Fa-f0-9]{4}-[A-Fa-f0-9]{4}-[A-Fa-f0-9]{12}$'
        ) THEN
            RAISE_APPLICATION_ERROR(-20001, 'Identificador da operação deve ser UUID.');
        END IF;
        IF v_categoria IS NULL
           OR v_categoria NOT IN ('ACCESS', 'CHANGE', 'INTEGRATION', 'ERROR', 'PERFORMANCE') THEN
            RAISE_APPLICATION_ERROR(-20002, 'Categoria de evento inválida.');
        END IF;
        IF v_resultado IS NULL
           OR v_resultado NOT IN ('STARTED', 'SUCCEEDED', 'FAILED', 'PARTIAL', 'DENIED') THEN
            RAISE_APPLICATION_ERROR(-20003, 'Resultado de evento inválido.');
        END IF;
        IF v_origem IS NULL
           OR v_origem NOT IN ('FRONTEND', 'BACKEND', 'ORACLE', 'TASY', 'STORAGE') THEN
            RAISE_APPLICATION_ERROR(-20004, 'Origem de evento inválida.');
        END IF;
        IF TRIM(ds_acao_p) IS NULL THEN
            RAISE_APPLICATION_ERROR(-20005, 'Ação do evento é obrigatória.');
        END IF;
        IF ds_detalhe_p IS NOT NULL AND DBMS_LOB.GETLENGTH(ds_detalhe_p) > 16000 THEN
            RAISE_APPLICATION_ERROR(-20006, 'Detalhe do evento excede 16000 caracteres.');
        END IF;
        IF nr_duracao_ms_p IS NOT NULL AND nr_duracao_ms_p < 0 THEN
            RAISE_APPLICATION_ERROR(-20007, 'Duração não pode ser negativa.');
        END IF;
        IF nr_resultados_p IS NOT NULL AND nr_resultados_p < 0 THEN
            RAISE_APPLICATION_ERROR(-20008, 'Quantidade de resultados não pode ser negativa.');
        END IF;

        nr_sequencia_p := interface_log_evento_seq.NEXTVAL;
        INSERT INTO interface_log_evento (
            nr_sequencia, id_operacao, ie_categoria, ds_acao, ie_resultado,
            nm_usuario, cd_perfil, cd_estabelecimento, ds_ambiente, ie_origem,
            ie_tipo_recurso, ds_id_recurso, ie_metodo_http, ds_endpoint,
            cd_status_http, nr_duracao_ms, nr_resultados, ds_codigo_erro,
            ds_etapa_erro, ds_resumo_erro, ds_detalhe
        ) VALUES (
            nr_sequencia_p, id_operacao_p, v_categoria, TRIM(ds_acao_p), v_resultado,
            TRIM(nm_usuario_p), cd_perfil_p, cd_estabelecimento_p, TRIM(ds_ambiente_p), v_origem,
            UPPER(TRIM(ie_tipo_recurso_p)), TRIM(ds_id_recurso_p), UPPER(TRIM(ie_metodo_http_p)),
            TRIM(ds_endpoint_p), cd_status_http_p, nr_duracao_ms_p, nr_resultados_p,
            TRIM(ds_codigo_erro_p), TRIM(ds_etapa_erro_p), SUBSTR(TRIM(ds_resumo_erro_p), 1, 1000),
            ds_detalhe_p
        );
        /* Sem COMMIT: a camada chamadora controla a transação/conexão do evento. */
    END registrar_evento;

    PROCEDURE consultar_eventos (
        dt_inicio_p           IN TIMESTAMP WITH TIME ZONE,
        dt_fim_p              IN TIMESTAMP WITH TIME ZONE,
        nm_usuario_p          IN VARCHAR2,
        cd_perfil_p           IN NUMBER,
        cd_estabelecimento_p  IN NUMBER,
        ds_ambiente_p         IN VARCHAR2,
        ie_categoria_p        IN VARCHAR2,
        ds_acao_p             IN VARCHAR2,
        ie_resultado_p        IN VARCHAR2,
        ie_tipo_recurso_p     IN VARCHAR2,
        ds_id_recurso_p       IN VARCHAR2,
        id_operacao_p         IN VARCHAR2,
        offset_p              IN NUMBER,
        limite_p              IN NUMBER,
        total_p               OUT NUMBER,
        eventos_p             OUT SYS_REFCURSOR
    ) IS
        v_categoria VARCHAR2(20) := UPPER(TRIM(ie_categoria_p));
        v_resultado VARCHAR2(12) := UPPER(TRIM(ie_resultado_p));
        v_offset NUMBER := NVL(offset_p, 0);
        v_limite NUMBER := NVL(limite_p, 50);
    BEGIN
        IF dt_inicio_p IS NULL OR dt_fim_p IS NULL OR dt_fim_p <= dt_inicio_p THEN
            RAISE_APPLICATION_ERROR(-20011, 'Informe um intervalo de datas válido.');
        END IF;
        IF dt_fim_p - dt_inicio_p > INTERVAL '366' DAY THEN
            RAISE_APPLICATION_ERROR(-20016, 'O período de consulta não pode exceder 366 dias.');
        END IF;
        IF v_offset < 0 OR v_offset <> TRUNC(v_offset) THEN
            RAISE_APPLICATION_ERROR(-20012, 'Offset deve ser um inteiro não negativo.');
        END IF;
        IF v_limite < 1 OR v_limite > 100 OR v_limite <> TRUNC(v_limite) THEN
            RAISE_APPLICATION_ERROR(-20013, 'Limite deve ser um inteiro entre 1 e 100.');
        END IF;
        IF v_categoria IS NOT NULL
           AND v_categoria NOT IN ('ACCESS', 'CHANGE', 'INTEGRATION', 'ERROR', 'PERFORMANCE') THEN
            RAISE_APPLICATION_ERROR(-20014, 'Categoria de evento inválida.');
        END IF;
        IF v_resultado IS NOT NULL
           AND v_resultado NOT IN ('STARTED', 'SUCCEEDED', 'FAILED', 'PARTIAL', 'DENIED') THEN
            RAISE_APPLICATION_ERROR(-20015, 'Resultado de evento inválido.');
        END IF;

        SELECT COUNT(*)
          INTO total_p
          FROM interface_log_evento e
         WHERE e.dt_ocorrencia >= dt_inicio_p
           AND e.dt_ocorrencia < dt_fim_p
           AND (nm_usuario_p IS NULL OR e.nm_usuario = TRIM(nm_usuario_p))
           AND (cd_perfil_p IS NULL OR e.cd_perfil = cd_perfil_p)
           AND (cd_estabelecimento_p IS NULL OR e.cd_estabelecimento = cd_estabelecimento_p)
           AND (ds_ambiente_p IS NULL OR e.ds_ambiente = UPPER(TRIM(ds_ambiente_p)))
           AND (v_categoria IS NULL OR e.ie_categoria = v_categoria)
           AND (ds_acao_p IS NULL OR e.ds_acao = TRIM(ds_acao_p))
           AND (v_resultado IS NULL OR e.ie_resultado = v_resultado)
           AND (ie_tipo_recurso_p IS NULL OR e.ie_tipo_recurso = UPPER(TRIM(ie_tipo_recurso_p)))
           AND (ds_id_recurso_p IS NULL OR e.ds_id_recurso = TRIM(ds_id_recurso_p))
           AND (id_operacao_p IS NULL OR e.id_operacao = TRIM(id_operacao_p));

        OPEN eventos_p FOR
            SELECT nr_sequencia, dt_ocorrencia, id_operacao, ie_categoria, ds_acao,
                   ie_resultado, nm_usuario, cd_perfil, cd_estabelecimento, ds_ambiente,
                   ie_origem, ie_tipo_recurso, ds_id_recurso, ie_metodo_http, ds_endpoint,
                   cd_status_http, nr_duracao_ms, nr_resultados, ds_codigo_erro,
                   ds_etapa_erro, ds_resumo_erro, ds_detalhe
              FROM (
                    SELECT e.*,
                           ROW_NUMBER() OVER (
                               ORDER BY e.dt_ocorrencia DESC, e.nr_sequencia DESC
                           ) rn
                      FROM interface_log_evento e
                     WHERE e.dt_ocorrencia >= dt_inicio_p
                       AND e.dt_ocorrencia < dt_fim_p
                       AND (nm_usuario_p IS NULL OR e.nm_usuario = TRIM(nm_usuario_p))
                       AND (cd_perfil_p IS NULL OR e.cd_perfil = cd_perfil_p)
                       AND (cd_estabelecimento_p IS NULL OR e.cd_estabelecimento = cd_estabelecimento_p)
                       AND (ds_ambiente_p IS NULL OR e.ds_ambiente = UPPER(TRIM(ds_ambiente_p)))
                       AND (v_categoria IS NULL OR e.ie_categoria = v_categoria)
                       AND (ds_acao_p IS NULL OR e.ds_acao = TRIM(ds_acao_p))
                       AND (v_resultado IS NULL OR e.ie_resultado = v_resultado)
                       AND (ie_tipo_recurso_p IS NULL OR e.ie_tipo_recurso = UPPER(TRIM(ie_tipo_recurso_p)))
                       AND (ds_id_recurso_p IS NULL OR e.ds_id_recurso = TRIM(ds_id_recurso_p))
                       AND (id_operacao_p IS NULL OR e.id_operacao = TRIM(id_operacao_p))
                   )
             WHERE rn > v_offset
               AND rn <= v_offset + v_limite
             ORDER BY rn;
    END consultar_eventos;

    PROCEDURE expurgar_eventos (
        dias_acesso_p          IN NUMBER,
        dias_diagnostico_p     IN NUMBER,
        dias_desempenho_p      IN NUMBER,
        tamanho_lote_p         IN NUMBER,
        total_excluido_p       OUT NUMBER
    ) IS
        v_lote NUMBER := NVL(tamanho_lote_p, 5000);
        v_excluidos NUMBER;
    BEGIN
        IF dias_acesso_p IS NULL OR dias_diagnostico_p IS NULL OR dias_desempenho_p IS NULL
           OR dias_acesso_p < 1 OR dias_diagnostico_p < 1 OR dias_desempenho_p < 1 THEN
            RAISE_APPLICATION_ERROR(-20021, 'Retenção deve ser de pelo menos um dia.');
        END IF;
        IF v_lote < 1 OR v_lote > 50000 OR v_lote <> TRUNC(v_lote) THEN
            RAISE_APPLICATION_ERROR(-20022, 'Tamanho do lote deve ser inteiro entre 1 e 50000.');
        END IF;

        total_excluido_p := 0;
        LOOP
            DELETE FROM interface_log_evento
             WHERE ROWID IN (
                   SELECT rid
                     FROM (
                           SELECT ROWID rid
                             FROM interface_log_evento
                            WHERE (
                                ie_categoria IN ('ACCESS', 'CHANGE')
                                AND dt_ocorrencia < SYSTIMESTAMP - NUMTODSINTERVAL(dias_acesso_p, 'DAY')
                            ) OR (
                                ie_categoria IN ('INTEGRATION', 'ERROR')
                                AND dt_ocorrencia < SYSTIMESTAMP - NUMTODSINTERVAL(dias_diagnostico_p, 'DAY')
                            ) OR (
                                ie_categoria = 'PERFORMANCE'
                                AND dt_ocorrencia < SYSTIMESTAMP - NUMTODSINTERVAL(dias_desempenho_p, 'DAY')
                            )
                            ORDER BY dt_ocorrencia
                          )
                    WHERE ROWNUM <= v_lote
             );
            v_excluidos := SQL%ROWCOUNT;
            total_excluido_p := total_excluido_p + v_excluidos;
            EXIT WHEN v_excluidos = 0;
            COMMIT;
        END LOOP;
    END expurgar_eventos;
END interface_log_eventos_pck;
/
