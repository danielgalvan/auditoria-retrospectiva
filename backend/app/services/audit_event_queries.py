"""Acesso paginado à trilha de eventos de auditoria persistida no Oracle."""

from datetime import date, datetime, time, timedelta, timezone
import json
from typing import Any

import oracledb

_SAO_PAULO = timezone(timedelta(hours=-3), name="America/Sao_Paulo")


def _oracle_datetime(value: date) -> datetime:
    return datetime.combine(value, time.min, tzinfo=_SAO_PAULO)


def _read_clob(value: Any) -> Any:
    if value is None:
        return None
    content = value.read() if hasattr(value, "read") else value
    if not isinstance(content, str) or not content:
        return content
    try:
        return json.loads(content)
    except (json.JSONDecodeError, TypeError):
        return content


def _iso_datetime(value: Any) -> str | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.isoformat()
    return str(value)


def query_audit_events(
    connection: Any,
    *,
    date_from: date,
    date_to: date,
    username: str | None,
    profile_code: int | None,
    establishment: int | None,
    environment: str,
    category: str | None,
    action: str | None,
    outcome: str | None,
    resource_type: str | None,
    resource_id: str | None,
    operation_id: str | None,
    offset: int,
    limit: int,
) -> dict[str, Any]:
    """Chama a package Oracle e converte o cursor para o contrato da interface."""
    cursor = connection.cursor()
    result_cursor = None
    try:
        total = cursor.var(int)
        events = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_LOG_EVENTOS_PCK.CONSULTAR_EVENTOS",
            [
                _oracle_datetime(date_from),
                _oracle_datetime(date_to + timedelta(days=1)),
                username.strip() if username and username.strip() else None,
                profile_code,
                establishment,
                environment,
                category,
                action.strip() if action and action.strip() else None,
                outcome,
                resource_type,
                resource_id.strip() if resource_id and resource_id.strip() else None,
                operation_id.strip() if operation_id and operation_id.strip() else None,
                offset,
                limit,
                total,
                events,
            ],
        )
        result_cursor = events.getvalue()
        rows = result_cursor.fetchall()
        items = [
            {
                "sequence": row[0],
                "occurredAt": _iso_datetime(row[1]),
                "operationId": row[2],
                "category": row[3],
                "action": row[4],
                "outcome": row[5],
                "username": row[6],
                "profileCode": row[7],
                "establishment": row[8],
                "environment": row[9],
                "source": row[10],
                "resourceType": row[11],
                "resourceId": row[12],
                "httpMethod": row[13],
                "endpoint": row[14],
                "httpStatus": row[15],
                "durationMs": float(row[16]) if row[16] is not None else None,
                "resultCount": row[17],
                "errorCode": row[18],
                "errorStage": row[19],
                "errorSummary": row[20],
                "details": _read_clob(row[21]),
            }
            for row in rows
        ]
        total_value = total.getvalue()
        return {
            "items": items,
            "total": int(total_value or 0),
            "offset": offset,
            "limit": limit,
        }
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()
