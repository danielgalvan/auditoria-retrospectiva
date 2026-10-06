"""Persistência e consulta de métricas de desempenho dos endpoints."""

from typing import Any

from app.database.connection import get_connection
from app.services.audit_event_logging import current_audit_operation_id

INSERT_ENDPOINT_METRIC_SQL = """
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
        :operation_id,
        :endpoint,
        :method,
        :outcome,
        :duration_ms,
        :result_count,
        :error
    )
"""

ENDPOINT_METRICS_SUMMARY_SQL = """
    SELECT
        ds_endpoint,
        ie_metodo,
        COUNT(*) AS request_count,
        ROUND(AVG(nr_duracao_ms), 2) AS average_duration_ms,
        ROUND(PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY nr_duracao_ms), 2) AS p95_duration_ms,
        ROUND(PERCENTILE_CONT(0.99) WITHIN GROUP (ORDER BY nr_duracao_ms), 2) AS p99_duration_ms,
        SUM(CASE WHEN ie_resultado = 'E' THEN 1 ELSE 0 END) AS error_count
    FROM interface_metrica_endpoint
    WHERE dt_registro >= SYSTIMESTAMP - NUMTODSINTERVAL(:hours, 'HOUR')
      AND (:endpoint IS NULL OR ds_endpoint = :endpoint)
    GROUP BY ds_endpoint, ie_metodo
    ORDER BY p95_duration_ms DESC NULLS LAST, request_count DESC
"""


class EndpointMetricsUnavailableError(RuntimeError):
    """O repositório Oracle de métricas ainda não está disponível."""


def record_endpoint_metric(
    connection_name: str,
    endpoint: str,
    method: str,
    duration_ms: float,
    result_count: int | None = None,
    error: Exception | None = None,
    operation_id: str | None = None,
) -> None:
    """Persiste uma métrica em conexão própria, sem afetar a transação da rota."""
    connection = None
    cursor = None
    try:
        connection = get_connection(connection_name)
        cursor = connection.cursor()
        cursor.execute(
            INSERT_ENDPOINT_METRIC_SQL,
            {
                "endpoint": endpoint,
                "operation_id": operation_id or current_audit_operation_id(),
                "method": method,
                "outcome": "E" if error else "S",
                "duration_ms": duration_ms,
                "result_count": result_count,
                "error": str(error)[:255] if error else None,
            },
        )
        connection.commit()
    except Exception:
        # A indisponibilidade da tabela de métricas não pode indisponibilizar a API.
        pass
    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()


def schedule_endpoint_metric(background_tasks: Any | None, *args, **kwargs) -> None:
    """Agenda a gravação fora do caminho síncrono da resposta HTTP."""
    if "operation_id" not in kwargs:
        operation_id = current_audit_operation_id()
        if operation_id is not None:
            kwargs["operation_id"] = operation_id
    if background_tasks is None:
        record_endpoint_metric(*args, **kwargs)
        return
    background_tasks.add_task(record_endpoint_metric, *args, **kwargs)


def get_endpoint_metrics_summary(
    connection: Any, hours: int, endpoint: str | None = None
) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    try:
        try:
            cursor.execute(
                ENDPOINT_METRICS_SUMMARY_SQL,
                {"hours": hours, "endpoint": endpoint},
            )
            columns = [column[0].lower() for column in cursor.description]
            return [dict(zip(columns, row)) for row in cursor.fetchall()]
        except Exception as error:
            raise EndpointMetricsUnavailableError(
                "O repositório de métricas não está disponível. "
                "Execute o script database/tables/interface_metrica_endpoint.sql."
            ) from error
    finally:
        cursor.close()
