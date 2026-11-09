"""Persistência compartilhada do estado e dos resultados dos lotes no Oracle."""

import json
from typing import Any

import oracledb


_PACKAGE = "INTERFACE_AUDITORIA_LOTE_DECISAO_PCK"
_INTERRUPTED_MESSAGE = (
    "O lote foi interrompido. Atualize a análise e confira os itens antes de tentar novamente."
)


def _json_clob(cursor: Any, value: Any) -> Any:
    result = cursor.var(oracledb.DB_TYPE_CLOB)
    result.setvalue(
        0,
        None if value is None else json.dumps(value, ensure_ascii=False, default=str),
    )
    return result


def _read_lob(value: Any) -> Any:
    return value.read() if hasattr(value, "read") else value


def _read_json(value: Any, default: Any) -> Any:
    serialized = _read_lob(value)
    if not serialized:
        return default
    try:
        return json.loads(serialized)
    except (TypeError, ValueError):
        return default


def _public_progress(row: tuple[Any, ...]) -> dict[str, Any]:
    result = _read_json(row[12], {})
    details = _read_json(row[6], {})
    if not isinstance(result, dict):
        result = {}
    if not isinstance(details, dict):
        details = {}
    failures = result.get("failures") or []
    if not isinstance(failures, list):
        failures = []
    return {
        "operationId": str(row[0]),
        "auditNumber": int(row[2]),
        "transactionId": int(row[3]) if row[3] is not None else None,
        "operation": str(row[4]),
        "purpose": str(row[5] or "selected_items"),
        "displayDetails": details,
        "status": str(row[7]),
        "processed": int(row[8] or 0),
        "total": int(row[9] or 0),
        "succeededCount": int(row[10] or 0),
        "failureCount": int(row[11] or 0),
        "failureSamples": [
            {
                "clientId": str(item.get("client_id", "")),
                "message": str(item.get("message", "")),
            }
            for item in failures
            if isinstance(item, dict)
        ][:3],
        "elapsedMs": result.get("elapsed_ms"),
        "error": row[13],
    }


def _fetch_progress(cursor: Any, procedure: str, parameters: list[Any]) -> list[dict[str, Any]]:
    result_cursor = cursor.var(oracledb.CURSOR)
    cursor.callproc(f"{_PACKAGE}.{procedure}", [*parameters, result_cursor])
    rows_cursor = result_cursor.getvalue()
    if rows_cursor is None:
        return []
    try:
        return [_public_progress(row) for row in rows_cursor.fetchall()]
    finally:
        rows_cursor.close()


def start_billing_item_batch_progress(
    connection_object: Any,
    operation_id: str,
    *,
    audit_number: int,
    transaction_id: int,
    connection: str,
    username: str,
    operation: str,
    total: int,
    purpose: str = "selected_items",
    display_details: dict[str, Any] | None = None,
) -> bool:
    cursor = connection_object.cursor()
    accepted = cursor.var(str, size=1)
    try:
        cursor.callproc(
            f"{_PACKAGE}.REGISTRAR",
            [
                operation_id,
                connection,
                audit_number,
                transaction_id,
                username,
                operation,
                purpose,
                _json_clob(cursor, display_details or {}),
                total,
                accepted,
            ],
        )
        connection_object.commit()
        return str(accepted.getvalue() or "N") == "S"
    except Exception:
        connection_object.rollback()
        raise
    finally:
        cursor.close()


def mark_billing_item_batch_running(connection_object: Any, operation_id: str) -> bool:
    cursor = connection_object.cursor()
    accepted = cursor.var(str, size=1)
    try:
        cursor.callproc(f"{_PACKAGE}.MARCAR_EXECUTANDO", [operation_id, accepted])
        connection_object.commit()
        return str(accepted.getvalue() or "N") == "S"
    except Exception:
        connection_object.rollback()
        raise
    finally:
        cursor.close()


def update_billing_item_batch_progress(
    connection_object: Any, operation_id: str, progress: dict[str, Any]
) -> None:
    result = {
        "failures": progress.get("failure_samples") or [],
        "elapsed_ms": progress.get("elapsed_ms"),
    }
    cursor = connection_object.cursor()
    try:
        cursor.callproc(
            f"{_PACKAGE}.ATUALIZAR",
            [
                operation_id,
                int(progress.get("processed") or 0),
                int(progress.get("succeeded") or 0),
                int(progress.get("failures") or 0),
                _json_clob(cursor, result),
            ],
        )
        connection_object.commit()
    except Exception:
        connection_object.rollback()
        raise
    finally:
        cursor.close()


def complete_billing_item_batch_progress(
    connection_object: Any, operation_id: str, result: dict[str, Any]
) -> None:
    succeeded = result.get("succeeded") or []
    failures = result.get("failures") or []
    summary = {
        "elapsed_ms": result.get("elapsed_ms"),
        "failures": failures[:3],
    }
    cursor = connection_object.cursor()
    try:
        cursor.callproc(
            f"{_PACKAGE}.CONCLUIR",
            [
                operation_id,
                result.get("transaction_id"),
                len(succeeded) + len(failures),
                len(succeeded),
                len(failures),
                _json_clob(cursor, summary),
            ],
        )
        connection_object.commit()
    except Exception:
        connection_object.rollback()
        raise
    finally:
        cursor.close()


def fail_billing_item_batch_progress(
    connection_object: Any, operation_id: str, _internal_error: Exception | str
) -> None:
    """Fecha o lote com uma mensagem pública fixa; o erro detalhado fica no log."""
    cursor = connection_object.cursor()
    try:
        cursor.callproc(
            f"{_PACKAGE}.FALHAR",
            [operation_id, _INTERRUPTED_MESSAGE, _json_clob(cursor, {})],
        )
        connection_object.commit()
    except Exception:
        connection_object.rollback()
        raise
    finally:
        cursor.close()


def discard_billing_item_batch_progress(connection_object: Any, operation_id: str) -> None:
    cursor = connection_object.cursor()
    try:
        cursor.callproc(f"{_PACKAGE}.DESCARTAR", [operation_id])
        connection_object.commit()
    except Exception:
        connection_object.rollback()
        raise
    finally:
        cursor.close()


def is_billing_item_batch_running(
    connection_object: Any, connection: str, audit_number: int
) -> bool:
    return get_active_billing_item_batch(connection_object, connection, audit_number) is not None


def get_active_billing_item_batch(
    connection_object: Any, connection: str, audit_number: int
) -> dict[str, Any] | None:
    cursor = connection_object.cursor()
    try:
        items = _fetch_progress(cursor, "OBTER_ATIVO", [connection, audit_number])
        connection_object.commit()
        return items[0] if items else None
    except Exception:
        connection_object.rollback()
        raise
    finally:
        cursor.close()


def list_billing_item_batch_progress(
    connection_object: Any, *, connection: str, username: str, limit: int = 10
) -> list[dict[str, Any]]:
    cursor = connection_object.cursor()
    try:
        items = _fetch_progress(cursor, "LISTAR", [connection, username, limit])
        connection_object.commit()
        return items
    except Exception:
        connection_object.rollback()
        raise
    finally:
        cursor.close()
