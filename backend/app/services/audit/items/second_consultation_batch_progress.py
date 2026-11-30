"""Persistência Oracle própria para o progresso do lote de Segunda Consulta."""

import json
from typing import Any

import oracledb
from fastapi import HTTPException


_TABLE = "interface_aud_seg_cons_lote"
_DECISION_CODES = {"glosar": "G", "liberar": "L"}
_SCOPE_CODES = {"selected": "S", "unselected": "N"}
_TERMINAL_STATUSES = {"completed", "failed", "skipped"}
_INTERRUPTED_MESSAGE = (
    "O processamento foi interrompido antes da conclusão. "
    "Confira as guias já processadas antes de iniciar outro lote."
)


def _error_summary(value: Any) -> str | None:
    if value is None:
        return None
    summary = str(value).strip()
    return summary[:1000] or None


def _json_clob(cursor: Any, value: dict[str, Any]) -> Any:
    result = cursor.var(oracledb.DB_TYPE_CLOB)
    result.setvalue(
        0,
        json.dumps(value, ensure_ascii=False, default=str),
    )
    return result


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
    """Registra o lote e todos os estados iniciais numa transação Oracle."""
    decision_code = _DECISION_CODES.get(decision)
    scope_code = _SCOPE_CODES.get(scope)
    if decision_code is None or scope_code is None:
        raise ValueError("Decisão ou conjunto inválido para o lote da Segunda Consulta.")

    eligible_numbers = {audit_number for audit_number, _, _ in eligible}
    results_by_number = {
        int(result["analysisNumber"]): result for result in preflight_results
    }
    cursor = connection.cursor()
    try:
        cursor.execute(
            f"""
            UPDATE {_TABLE}
               SET ie_status = 'failed',
                   ds_erro = :interrupted_message,
                   dt_atualizacao = SYSTIMESTAMP,
                   dt_finalizacao = SYSTIMESTAMP
             WHERE ie_status IN ('queued', 'running')
               AND dt_atualizacao < SYSTIMESTAMP - INTERVAL '12' HOUR
            """,
            {"interrupted_message": _INTERRUPTED_MESSAGE},
        )
        cursor.execute(
            f"""
            DELETE FROM {_TABLE}
             WHERE ie_status IN ('completed', 'failed', 'skipped')
               AND dt_atualizacao < SYSTIMESTAMP - INTERVAL '1' DAY
               AND nr_id_operacao NOT IN (
                    SELECT nr_id_operacao
                      FROM {_TABLE}
                     WHERE ie_status IN ('queued', 'running')
               )
            """
        )
        for audit_number, guides in targets.items():
            initial_result = results_by_number.get(int(audit_number), {})
            initial_status = (
                "queued"
                if audit_number in eligible_numbers
                else initial_result.get("status", "failed")
            )
            cursor.execute(
                f"""
                INSERT INTO {_TABLE} (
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
                    :batch_id,
                    :connection_name,
                    :establishment,
                    :username,
                    :audit_number,
                    :decision_code,
                    :scope_code,
                    :status,
                    :guide_count,
                    :result_json,
                    :error_message
                )
                """,
                {
                    "batch_id": batch_id,
                    "connection_name": connection_name.strip().upper(),
                    "establishment": int(establishment),
                    "username": username.strip().upper(),
                    "audit_number": int(audit_number),
                    "decision_code": decision_code,
                    "scope_code": scope_code,
                    "status": initial_status,
                    "guide_count": len(guides),
                    "result_json": _json_clob(cursor, initial_result),
                    "error_message": _error_summary(initial_result.get("reason")),
                },
            )
        connection.commit()
    except oracledb.DatabaseError as error:
        connection.rollback()
        detail = error.args[0] if error.args else None
        if abs(int(getattr(detail, "code", 0) or 0)) == 1:
            raise ValueError(
                "Já existe um lote em andamento para uma ou mais análises selecionadas."
            ) from error
        raise
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def mark_second_consultation_analysis_running(
    connection: Any, batch_id: str, audit_number: int
) -> bool:
    cursor = connection.cursor()
    try:
        cursor.execute(
            f"""
            UPDATE {_TABLE}
               SET ie_status = 'failed',
                   ds_erro = :interrupted_message,
                   dt_atualizacao = SYSTIMESTAMP,
                   dt_finalizacao = SYSTIMESTAMP
             WHERE nr_id_operacao = :batch_id
               AND ie_status IN ('queued', 'running')
               AND dt_atualizacao < SYSTIMESTAMP - INTERVAL '12' HOUR
            """,
            {"interrupted_message": _INTERRUPTED_MESSAGE, "batch_id": batch_id},
        )
        connection.commit()
        cursor.execute(
            f"""
            UPDATE {_TABLE}
               SET ie_status = 'running',
                   dt_atualizacao = SYSTIMESTAMP
             WHERE nr_id_operacao = :batch_id
               AND nr_seq_analise = :audit_number
               AND ie_status = 'queued'
            """,
            {"batch_id": batch_id, "audit_number": audit_number},
        )
        accepted = cursor.rowcount == 1
        connection.commit()
        return accepted
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def update_second_consultation_analysis_progress(
    connection: Any,
    batch_id: str,
    audit_number: int,
    *,
    attempted_guides: int,
    successful_guides: int,
    processed_items: int,
    failures: list[dict[str, Any]],
) -> None:
    result = {
        "failures": failures,
        "attemptedGuides": attempted_guides,
        "processedGuides": successful_guides,
        "processedItems": processed_items,
    }
    cursor = connection.cursor()
    try:
        cursor.execute(
            f"""
            UPDATE {_TABLE}
               SET qt_guias_processadas = :attempted_guides,
                   qt_guias_sucesso = :successful_guides,
                   qt_itens_processados = :processed_items,
                   ds_resultado_json = :result_json,
                   dt_atualizacao = SYSTIMESTAMP
             WHERE nr_id_operacao = :batch_id
               AND nr_seq_analise = :audit_number
               AND ie_status = 'running'
            """,
            {
                "attempted_guides": attempted_guides,
                "successful_guides": successful_guides,
                "processed_items": processed_items,
                "result_json": _json_clob(cursor, result),
                "batch_id": batch_id,
                "audit_number": audit_number,
            },
        )
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def finish_second_consultation_analysis(
    connection: Any,
    batch_id: str,
    audit_number: int,
    result: dict[str, Any],
) -> None:
    status = result.get("status")
    if status == "succeeded":
        status = "completed"
        result = {**result, "status": status}
    if status not in _TERMINAL_STATUSES:
        status = "failed"
        result = {
            **result,
            "status": status,
            "reason": result.get("reason") or "Resultado final inválido do processamento.",
        }
    cursor = connection.cursor()
    try:
        cursor.execute(
            f"""
            UPDATE {_TABLE}
               SET ie_status = :status,
                   qt_guias_processadas = :attempted_guides,
                   qt_guias_sucesso = :successful_guides,
                   qt_itens_processados = :processed_items,
                   ds_resultado_json = :result_json,
                   ds_erro = :error_message,
                   dt_atualizacao = SYSTIMESTAMP,
                   dt_finalizacao = SYSTIMESTAMP
             WHERE nr_id_operacao = :batch_id
               AND nr_seq_analise = :audit_number
               AND ie_status IN ('queued', 'running')
            """,
            {
                "status": status,
                "attempted_guides": int(
                    result.get("attemptedGuides", result.get("processedGuides", 0))
                    or 0
                ),
                "successful_guides": int(result.get("processedGuides") or 0),
                "processed_items": int(result.get("processedItems") or 0),
                "result_json": _json_clob(cursor, result),
                "error_message": _error_summary(result.get("reason")),
                "batch_id": batch_id,
                "audit_number": audit_number,
            },
        )
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def get_second_consultation_batch_progress(
    connection: Any,
    batch_id: str,
    *,
    connection_name: str,
    username: str,
    establishment: int,
) -> dict[str, Any]:
    cursor = connection.cursor()
    try:
        cursor.execute(
            f"""
            UPDATE {_TABLE}
               SET ie_status = 'failed',
                   ds_erro = :interrupted_message,
                   dt_atualizacao = SYSTIMESTAMP,
                   dt_finalizacao = SYSTIMESTAMP
             WHERE nr_id_operacao = :batch_id
               AND nm_conexao = :connection_name
               AND nm_usuario = :username
               AND cd_estabelecimento = :establishment
               AND ie_status IN ('queued', 'running')
               AND dt_atualizacao < SYSTIMESTAMP - INTERVAL '12' HOUR
            """,
            {
                "interrupted_message": _INTERRUPTED_MESSAGE,
                "batch_id": batch_id,
                "connection_name": connection_name.strip().upper(),
                "username": username.strip().upper(),
                "establishment": int(establishment),
            },
        )
        connection.commit()
        cursor.execute(
            f"""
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
              FROM {_TABLE}
             WHERE nr_id_operacao = :batch_id
               AND nm_conexao = :connection_name
               AND nm_usuario = :username
               AND cd_estabelecimento = :establishment
             ORDER BY nr_seq_analise
            """,
            {
                "batch_id": batch_id,
                "connection_name": connection_name.strip().upper(),
                "username": username.strip().upper(),
                "establishment": int(establishment),
            },
        )
        rows = cursor.fetchall()
    finally:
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
