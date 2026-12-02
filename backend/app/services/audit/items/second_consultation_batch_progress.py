"""Adaptadores Oracle para a persistência do lote de Segunda Consulta."""

import json
from typing import Any

import oracledb

from app.services.audit.items.second_consultation_batch_progress_read import (
    get_second_consultation_batch_progress as get_second_consultation_batch_progress,
)


def _json_clob(cursor: Any, value: dict[str, Any]) -> Any:
    result = cursor.var(oracledb.DB_TYPE_CLOB)
    result.setvalue(0, json.dumps(value, ensure_ascii=False, default=str))
    return result


def register_second_consultation_batch(
    connection: Any,
    *,
    batch_id: str,
    connection_name: str,
    establishment: int,
    username: str,
    scope: str,
    decision: str,
    targets: dict[int, list[dict[str, Any]]],
    eligible: list[tuple[int, int, list[dict[str, Any]]]],
    preflight_results: list[dict[str, Any]],
) -> None:
    """Envia os dados iniciais ao package, que controla os estados do lote."""
    eligible_numbers = {audit_number for audit_number, _, _ in eligible}
    results_by_number = {
        int(result["analysisNumber"]): result for result in preflight_results
    }
    payload = {
        "batchId": batch_id,
        "connectionName": connection_name.strip().upper(),
        "establishment": int(establishment),
        "username": username.strip().upper(),
        "scope": scope,
        "decision": decision,
        "analyses": [],
    }
    for audit_number, guides in targets.items():
        initial_result = results_by_number.get(int(audit_number), {})
        payload["analyses"].append(
            {
                "number": int(audit_number),
                "guideCount": len(guides),
                "eligible": "S" if audit_number in eligible_numbers else "N",
                "status": initial_result.get("status", "failed"),
                "reason": initial_result.get("reason"),
            }
        )

    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_AUD_SEG_CONS_LOTE_PCK.REGISTRAR_LOTE",
            [_json_clob(cursor, payload)],
        )
    except oracledb.DatabaseError as error:
        connection.rollback()
        detail = error.args[0] if error.args else None
        code = abs(int(getattr(detail, "code", 0) or 0))
        if code == 20509:
            raise ValueError(
                "Já existe um lote em andamento para uma ou mais análises selecionadas."
            ) from error
        if code == 20510:
            message = str(getattr(detail, "message", "")).splitlines()[0]
            raise ValueError(message.split(": ", 1)[-1]) from error
        raise
    finally:
        cursor.close()


def mark_second_consultation_analysis_running(
    connection: Any, batch_id: str, audit_number: int
) -> bool:
    cursor = connection.cursor()
    try:
        accepted = cursor.var(str, size=1)
        cursor.callproc(
            "INTERFACE_AUD_SEG_CONS_LOTE_PCK.MARCAR_EXECUTANDO",
            [batch_id, audit_number, accepted],
        )
        return str(accepted.getvalue() or "N").strip().upper() == "S"
    finally:
        cursor.close()


def finish_second_consultation_analysis(
    connection: Any,
    batch_id: str,
    audit_number: int,
    result: dict[str, Any],
) -> None:
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_AUD_SEG_CONS_LOTE_PCK.FINALIZAR_ANALISE_LOTE",
            [
                batch_id,
                audit_number,
                str(result.get("status") or "failed"),
                int(
                    result.get("attemptedGuides", result.get("processedGuides", 0)) or 0
                ),
                int(result.get("processedGuides") or 0),
                int(result.get("processedItems") or 0),
                _json_clob(cursor, result),
                str(result.get("reason") or "")[:1000] or None,
            ],
        )
    finally:
        cursor.close()
