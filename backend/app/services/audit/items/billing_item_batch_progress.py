"""Registro em memória dos lotes de decisões em andamento e concluídos."""

from threading import RLock
from time import monotonic
from typing import Any


_PROGRESS_TTL_SECONDS = 24 * 60 * 60
_progress_lock = RLock()
_progress_by_operation: dict[str, dict[str, Any]] = {}
_active_by_analysis: dict[tuple[str, int], str] = {}


def _remove_expired_progress(now: float) -> None:
    expired = [
        operation_id
        for operation_id, progress in _progress_by_operation.items()
        if progress["status"] in {"completed", "failed"}
        and now - progress["updated_at"] > _PROGRESS_TTL_SECONDS
    ]
    for operation_id in expired:
        _progress_by_operation.pop(operation_id, None)


def start_billing_item_batch_progress(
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
    """Reserva a análise para um lote; impede dois lotes na mesma análise."""
    now = monotonic()
    key = (connection, audit_number)
    with _progress_lock:
        _remove_expired_progress(now)
        if key in _active_by_analysis or operation_id in _progress_by_operation:
            return False
        _progress_by_operation[operation_id] = {
            "operation_id": operation_id,
            "audit_number": audit_number,
            "transaction_id": transaction_id,
            "connection": connection,
            "username": username,
            "operation": operation,
            "purpose": purpose,
            "display_details": dict(display_details or {}),
            "status": "queued",
            "processed": 0,
            "total": total,
            "succeeded_count": 0,
            "failure_count": 0,
            "failure_samples": [],
            "result": None,
            "error": None,
            "started_at": now,
            "updated_at": now,
        }
        _active_by_analysis[key] = operation_id
        return True


def mark_billing_item_batch_running(operation_id: str) -> None:
    with _progress_lock:
        stored = _progress_by_operation.get(operation_id)
        if stored is not None and stored["status"] == "queued":
            stored.update({"status": "running", "updated_at": monotonic()})


def _release_analysis_lock(stored: dict[str, Any], operation_id: str) -> None:
    key = (stored["connection"], stored["audit_number"])
    if _active_by_analysis.get(key) == operation_id:
        _active_by_analysis.pop(key, None)


def update_billing_item_batch_progress(operation_id: str, progress: dict[str, Any]) -> None:
    with _progress_lock:
        stored = _progress_by_operation.get(operation_id)
        if stored is None or stored["status"] not in {"queued", "running"}:
            return
        stored.update(
            {
                "status": "running",
                "processed": int(progress.get("processed") or 0),
                "total": int(progress.get("total") or stored["total"]),
                "succeeded_count": int(progress.get("succeeded") or 0),
                "failure_count": int(progress.get("failures") or 0),
                "failure_samples": list(progress.get("failure_samples") or []),
                "updated_at": monotonic(),
            }
        )


def complete_billing_item_batch_progress(
    operation_id: str, result: dict[str, Any]
) -> None:
    with _progress_lock:
        stored = _progress_by_operation.get(operation_id)
        if stored is None:
            return
        stored.update(
            {
                "status": "completed",
                "processed": len(result.get("succeeded") or [])
                + len(result.get("failures") or []),
                "succeeded_count": len(result.get("succeeded") or []),
                "failure_count": len(result.get("failures") or []),
                "failure_samples": [
                    {
                        "client_id": str(item.get("client_id", "")),
                        "message": str(item.get("message", "")),
                    }
                    for item in (result.get("failures") or [])[:3]
                ],
                "result": result,
                "updated_at": monotonic(),
            }
        )
        _release_analysis_lock(stored, operation_id)


def fail_billing_item_batch_progress(operation_id: str, message: str) -> None:
    with _progress_lock:
        stored = _progress_by_operation.get(operation_id)
        if stored is None:
            return
        stored.update(
            {"status": "failed", "error": message, "updated_at": monotonic()}
        )
        _release_analysis_lock(stored, operation_id)


def discard_billing_item_batch_progress(operation_id: str) -> None:
    """Remove a reserva quando a requisição é recusada antes de entrar na fila."""
    with _progress_lock:
        stored = _progress_by_operation.pop(operation_id, None)
        if stored is not None:
            _release_analysis_lock(stored, operation_id)


def is_billing_item_batch_running(connection: str, audit_number: int) -> bool:
    with _progress_lock:
        operation_id = _active_by_analysis.get((connection, audit_number))
        stored = _progress_by_operation.get(operation_id or "")
        return bool(stored and stored["status"] in {"queued", "running"})


def get_active_billing_item_batch(
    connection: str, audit_number: int
) -> dict[str, Any] | None:
    with _progress_lock:
        operation_id = _active_by_analysis.get((connection, audit_number))
        stored = _progress_by_operation.get(operation_id or "")
        if not stored or stored["status"] not in {"queued", "running"}:
            return None
        return _public_progress(stored)


def _public_progress(stored: dict[str, Any]) -> dict[str, Any]:
    result = stored.get("result") or {}
    return {
        "operationId": stored["operation_id"],
        "auditNumber": stored["audit_number"],
        "transactionId": result.get("transaction_id", stored["transaction_id"]),
        "operation": stored["operation"],
        "purpose": stored.get("purpose", "selected_items"),
        "displayDetails": dict(stored.get("display_details") or {}),
        "status": stored["status"],
        "processed": stored["processed"],
        "total": stored["total"],
        "succeededCount": stored["succeeded_count"],
        "failureCount": stored["failure_count"],
        "failureSamples": [
            {
                "clientId": item["client_id"],
                "message": item["message"],
            }
            for item in stored["failure_samples"]
        ],
        "elapsedMs": result.get("elapsed_ms"),
        "error": stored["error"],
    }


def list_billing_item_batch_progress(
    *, connection: str, username: str, limit: int = 10
) -> list[dict[str, Any]]:
    now = monotonic()
    with _progress_lock:
        _remove_expired_progress(now)
        matches = [
            progress
            for progress in _progress_by_operation.values()
            if progress["connection"] == connection
            and progress["username"] == username
        ]
        matches.sort(key=lambda progress: progress["updated_at"], reverse=True)
        return [
            _public_progress(progress)
            for progress in matches[: max(1, limit)]
        ]
