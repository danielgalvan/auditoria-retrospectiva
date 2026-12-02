"""Leitura e consolidação do progresso do lote de Segunda Consulta."""

import json
from typing import Any

import oracledb
from fastapi import HTTPException


def _read_lob(value: Any) -> Any:
    return value.read() if hasattr(value, "read") else value


def _read_result(value: Any) -> dict[str, Any]:
    serialized = _read_lob(value)
    if not serialized:
        return {}
    try:
        result = json.loads(serialized)
    except (TypeError, ValueError):
        return {}
    return result if isinstance(result, dict) else {}


def _iso(value: Any) -> str | None:
    return value.isoformat() if value is not None else None


def get_second_consultation_batch_progress(
    connection: Any,
    batch_id: str,
    *,
    connection_name: str,
    username: str,
    establishment: int,
) -> dict[str, Any]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUD_SEG_CONS_LOTE_PCK.OBTER_LOTE",
            [
                batch_id,
                connection_name.strip().upper(),
                username.strip().upper(),
                int(establishment),
                output,
            ],
        )
        result_cursor = output.getvalue()
        rows = result_cursor.fetchall()
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()

    if not rows:
        raise HTTPException(
            status_code=404,
            detail="Lote da Segunda Consulta não encontrado ou expirado.",
        )

    results = []
    for row in rows:
        detail = _read_result(row[8])
        results.append(
            {
                **detail,
                "analysisNumber": int(row[0]),
                "scope": "selected" if row[1] == "S" else "unselected",
                "decision": "glosar" if row[2] == "G" else "liberar",
                "status": str(row[3]),
                "targetGuideCount": int(row[4] or 0),
                "attemptedGuides": int(row[5] or 0),
                "processedGuides": int(row[6] or 0),
                "processedItems": int(row[7] or 0),
                "reason": str(row[9]) if row[9] else detail.get("reason"),
            }
        )

    statuses = [result["status"] for result in results]
    active_count = sum(status in {"queued", "running"} for status in statuses)
    succeeded_count = sum(status == "completed" for status in statuses)
    failed_count = sum(status == "failed" for status in statuses)
    skipped_count = sum(status == "skipped" for status in statuses)
    if active_count:
        batch_status = "running"
    elif failed_count and (succeeded_count or skipped_count):
        batch_status = "partial"
    elif failed_count:
        batch_status = "failed"
    else:
        batch_status = "completed"
    failures = 0
    for result in results:
        if isinstance(result.get("failures"), list):
            failures += len(result["failures"])
    return {
        "batchId": batch_id,
        "scope": "selected" if rows[0][1] == "S" else "unselected",
        "decision": "glosar" if rows[0][2] == "G" else "liberar",
        "status": batch_status,
        "createdAt": _iso(min(row[10] for row in rows if row[10] is not None)),
        "updatedAt": _iso(max(row[11] for row in rows if row[11] is not None)),
        "totalAnalyses": len(rows),
        "pendingAnalyses": active_count,
        "completedAnalyses": succeeded_count,
        "finishedAnalysisCount": len(rows) - active_count,
        "targetGuideCount": sum(result["targetGuideCount"] for result in results),
        "pendingGuideCount": sum(
            max(
                result["targetGuideCount"] - result["attemptedGuides"],
                0,
            )
            for result in results
            if result["status"] in {"queued", "running"}
        ),
        "attemptedGuideCount": sum(result["attemptedGuides"] for result in results),
        "succeededGuideCount": sum(result["processedGuides"] for result in results),
        "processedItemCount": sum(result["processedItems"] for result in results),
        "guideFailureCount": failures,
        "succeededCount": succeeded_count,
        "failedCount": failed_count,
        "skippedFinalizedCount": skipped_count,
        "results": results,
    }
