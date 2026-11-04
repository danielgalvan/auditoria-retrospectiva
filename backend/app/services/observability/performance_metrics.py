"""Persistência e consulta de métricas de desempenho dos endpoints."""

from logging import getLogger
from typing import Any

import oracledb

from app.database.oracle_cursor import cursor_rows

from app.database.connection import get_connection
from app.services.observability.audit_event_logging import current_audit_operation_id


_LOGGER = getLogger(__name__)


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
        cursor.callproc(
            "INTERFACE_METRICA_ENDPOINT_PCK.REGISTRAR",
            [
                operation_id or current_audit_operation_id(),
                endpoint,
                method,
                "E" if error else "S",
                duration_ms,
                result_count,
                str(error)[:255] if error else None,
            ],
        )
        connection.commit()
    except Exception as error:
        # A indisponibilidade da tabela de métricas não pode indisponibilizar a API.
        _LOGGER.warning(
            "Falha ao persistir métrica de endpoint Oracle (%s).",
            type(error).__name__,
        )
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
    result_cursor = None
    try:
        try:
            result = cursor.var(oracledb.CURSOR)
            cursor.callproc(
                "INTERFACE_METRICA_ENDPOINT_PCK.OBTER_RESUMO",
                [hours, endpoint, result],
            )
            result_cursor = result.getvalue()
            return cursor_rows(result_cursor)
        except Exception as error:
            raise EndpointMetricsUnavailableError(
                "O repositório de métricas não está disponível. "
                "Execute database/plataforma/tables/interface_metrica_endpoint.sql e "
                "database/plataforma/packages/interface_metrica_endpoint_pck.sql."
            ) from error
    finally:
        try:
            if result_cursor is not None:
                result_cursor.close()
        finally:
            cursor.close()
