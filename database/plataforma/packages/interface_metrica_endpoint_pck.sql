/* Encapsula a persistência e a consulta das métricas de desempenho da interface. */
CREATE OR REPLACE PACKAGE interface_metrica_endpoint_pck AS
    PROCEDURE registrar (
        id_operacao_p    IN VARCHAR2,
        endpoint_p       IN VARCHAR2,
        metodo_p          IN VARCHAR2,
        resultado_p       IN VARCHAR2,
        duracao_ms_p      IN NUMBER,
        resultados_p      IN NUMBER,
        erro_p            IN VARCHAR2
    );

    PROCEDURE obter_resumo (
        horas_p           IN NUMBER,
        endpoint_p        IN VARCHAR2,
        c1                OUT SYS_REFCURSOR
    );
END interface_metrica_endpoint_pck;
/

CREATE OR REPLACE PACKAGE BODY interface_metrica_endpoint_pck AS
    PROCEDURE registrar (
        id_operacao_p    IN VARCHAR2,
        endpoint_p       IN VARCHAR2,
        metodo_p          IN VARCHAR2,
        resultado_p       IN VARCHAR2,
        duracao_ms_p      IN NUMBER,
        resultados_p      IN NUMBER,
        erro_p            IN VARCHAR2
    ) IS
    BEGIN
        INSERT INTO interface_metrica_endpoint (
            nr_sequencia,
            id_operacao,
            ds_endpoint,
            ie_metodo,
            ie_resultado,
            nr_duracao_ms,
            nr_resultados,
            ds_erro
        ) VALUES (
            interface_metrica_endpoint_seq.NEXTVAL,
            id_operacao_p,
            endpoint_p,
            metodo_p,
            resultado_p,
            duracao_ms_p,
            resultados_p,
            erro_p
        );
    END registrar;

    PROCEDURE obter_resumo (
        horas_p           IN NUMBER,
        endpoint_p        IN VARCHAR2,
        c1                OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN c1 FOR
            SELECT ds_endpoint,
                   ie_metodo,
                   COUNT(*) AS request_count,
                   ROUND(AVG(nr_duracao_ms), 2) AS average_duration_ms,
                   ROUND(
                       PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY nr_duracao_ms),
                       2
                   ) AS p95_duration_ms,
                   ROUND(
                       PERCENTILE_CONT(0.99) WITHIN GROUP (ORDER BY nr_duracao_ms),
                       2
                   ) AS p99_duration_ms,
                   SUM(CASE WHEN ie_resultado = 'E' THEN 1 ELSE 0 END) AS error_count
              FROM interface_metrica_endpoint
             WHERE dt_registro >= SYSTIMESTAMP - NUMTODSINTERVAL(horas_p, 'HOUR')
               AND (endpoint_p IS NULL OR ds_endpoint = endpoint_p)
             GROUP BY ds_endpoint, ie_metodo
             ORDER BY p95_duration_ms DESC NULLS LAST, request_count DESC;
    END obter_resumo;
END interface_metrica_endpoint_pck;
/
