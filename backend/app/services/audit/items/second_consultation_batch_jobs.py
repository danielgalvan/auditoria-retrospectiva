"""Executor isolado para decisões assíncronas da Segunda Consulta."""

from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
import logging
from typing import Any
from uuid import uuid4

from app.database.connection import get_connection
from app.services.audit.items.second_consultation_batch import (
    execute_second_consultation_analysis,
)
from app.services.audit.items.second_consultation_batch_progress import (
    finish_second_consultation_analysis,
    get_second_consultation_batch_progress,
    mark_second_consultation_analysis_running,
    register_second_consultation_batch,
    update_second_consultation_analysis_progress,
)
from app.services.auth.session.user_connection import get_user_connection
from app.services.observability.audit_event_logging import record_audit_event


_MAX_PARALLEL_ANALYSES = 2
_EXECUTOR = ThreadPoolExecutor(
    max_workers=_MAX_PARALLEL_ANALYSES,
    thread_name_prefix="second-consultation-batch",
)
_LOGGER = logging.getLogger(__name__)


def _public_outcome(result: dict[str, Any]) -> str:
    if result.get("status") == "succeeded":
        return "SUCCEEDED"
    if result.get("status") == "skipped":
        return "DENIED"
    if result.get("processedGuides") or result.get("processedItems"):
        return "PARTIAL"
    return "FAILED"


def _persist_result(
    connection_name: str,
    session: dict[str, Any],
    batch_id: str,
    audit_number: int,
    result: dict[str, Any],
    connection: Any | None,
) -> None:
    progress_connection = connection
    try:
        if progress_connection is None:
            progress_connection = get_connection(connection_name)
        finish_second_consultation_analysis(
            progress_connection,
            batch_id,
            audit_number,
            result,
        )
        return
    except Exception:
        _LOGGER.exception(
            "Não foi possível persistir o resultado da análise %s no lote %s.",
            audit_number,
            batch_id,
        )
        fallback_connection = None
        try:
            fallback_connection = get_connection(connection_name)
            finish_second_consultation_analysis(
                fallback_connection,
                batch_id,
                audit_number,
                result,
            )
        except Exception:
            _LOGGER.exception(
                "Falha ao persistir resultado da análise %s em nova conexão.",
                audit_number,
            )
        finally:
            if fallback_connection is not None:
                fallback_connection.close()
    finally:
        if connection is None and progress_connection is not None:
            try:
                progress_connection.close()
            except Exception:
                pass


def _run_analysis(
    *,
    batch_id: str,
    connection_name: str,
    session: dict[str, Any],
    audit_number: int,
    guides: list[dict[str, Any]],
    decision: str,
    scope: str,
) -> None:
    task_session = deepcopy(session)
    connection = None
    result: dict[str, Any]
    try:
        connection = get_user_connection(connection_name, task_session)
        started = mark_second_consultation_analysis_running(
            connection, batch_id, audit_number
        )
        if not started:
            result = {
                "analysisNumber": audit_number,
                "status": "skipped",
                "reason": "A análise não está mais pendente para este lote.",
                "attemptedGuides": 0,
                "processedGuides": 0,
                "processedItems": 0,
                "failures": [],
            }
        else:
            def save_progress(
                attempted_guides: int,
                successful_guides: int,
                processed_items: int,
                failures: list[dict[str, Any]],
            ) -> None:
                update_second_consultation_analysis_progress(
                    connection,
                    batch_id,
                    audit_number,
                    attempted_guides=attempted_guides,
                    successful_guides=successful_guides,
                    processed_items=processed_items,
                    failures=failures,
                )

            result = execute_second_consultation_analysis(
                connection,
                audit_number=audit_number,
                guides=guides,
                decision=decision,
                session=task_session,
                progress_callback=save_progress,
            )
    except Exception as error:
        result = {
            "analysisNumber": audit_number,
            "status": "failed",
            "reason": str(error).strip()
            or "Falha técnica ao processar a análise.",
            "attemptedGuides": 0,
            "processedGuides": 0,
            "processedItems": 0,
            "failures": [],
        }
    finally:
        _persist_result(
            connection_name,
            task_session,
            batch_id,
            audit_number,
            result,
            connection,
        )
        if connection is not None:
            try:
                connection.close()
            except Exception:
                pass

    try:
        record_audit_event(
            connection_name,
            task_session,
            category="CHANGE",
            action=f"second_consultation_batch_{decision}_analysis",
            outcome=_public_outcome(result),
            source="BACKEND",
            resource_type="ANALYSIS",
            resource_id=audit_number,
            http_method="POST",
            endpoint="/audits/second-consultation/batch",
            http_status=200 if result.get("status") != "failed" else 409,
            error_summary=(
                result.get("reason") if result.get("status") == "failed" else None
            ),
            details={
                "analysis_number": audit_number,
                "decision": decision,
                "scope": scope,
                "status": result.get("status"),
                "target_guide_count": len(guides),
                "processed_guide_count": result.get("processedGuides", 0),
                "processed_item_count": result.get("processedItems", 0),
            },
        )
    except Exception:
        _LOGGER.exception(
            "Não foi possível registrar o lote da Segunda Consulta para a análise %s.",
            audit_number,
        )


def start_second_consultation_batch(
    *,
    connection_name: str,
    session: dict[str, Any],
    scope: str,
    decision: str,
    targets: dict[int, list[dict[str, Any]]],
    eligible: list[tuple[int, int, list[dict[str, Any]]]],
    preflight_results: list[dict[str, Any]],
) -> dict[str, Any]:
    """Persiste o lote antes de enfileirar uma tarefa por análise."""
    if not targets:
        return {
            "batchId": None,
            "scope": scope,
            "decision": decision,
            "status": "completed",
            "totalAnalyses": 0,
            "pendingAnalyses": 0,
            "completedAnalyses": 0,
            "targetGuideCount": 0,
            "pendingGuideCount": 0,
            "attemptedGuideCount": 0,
            "succeededGuideCount": 0,
            "processedItemCount": 0,
            "guideFailureCount": 0,
            "succeededCount": 0,
            "failedCount": 0,
            "skippedFinalizedCount": 0,
            "results": [],
        }

    batch_id = str(uuid4())
    connection = get_user_connection(connection_name, session)
    try:
        register_second_consultation_batch(
            connection,
            batch_id=batch_id,
            connection_name=connection_name,
            establishment=int(session.get("establishment", 1)),
            username=session["username"],
            scope=scope,
            decision=decision,
            targets=targets,
            eligible=eligible,
            preflight_results=preflight_results,
        )
    finally:
        connection.close()

    submitted_numbers = set()
    try:
        for audit_number, _group_sequence, guides in eligible:
            _EXECUTOR.submit(
                _run_analysis,
                batch_id=batch_id,
                connection_name=connection_name,
                session=deepcopy(session),
                audit_number=audit_number,
                guides=deepcopy(guides),
                decision=decision,
                scope=scope,
            )
            submitted_numbers.add(audit_number)
    except Exception as error:
        _LOGGER.exception(
            "Falha ao enfileirar lote da Segunda Consulta %s.", batch_id
        )
        for audit_number, _, _ in eligible:
            if audit_number in submitted_numbers:
                continue
            failed_result = {
                "analysisNumber": audit_number,
                "status": "failed",
                "reason": str(error).strip()
                or "Não foi possível enfileirar a análise.",
                "attemptedGuides": 0,
                "processedGuides": 0,
                "processedItems": 0,
                "failures": [],
            }
            fallback_connection = None
            try:
                fallback_connection = get_user_connection(connection_name, session)
                finish_second_consultation_analysis(
                    fallback_connection,
                    batch_id,
                    audit_number,
                    failed_result,
                )
            except Exception:
                _LOGGER.exception(
                    "Não foi possível marcar a análise %s como falha de enfileiramento.",
                    audit_number,
                )
            finally:
                if fallback_connection is not None:
                    fallback_connection.close()

    progress_connection = get_user_connection(connection_name, session)
    try:
        return get_second_consultation_batch_progress(
            progress_connection,
            batch_id,
            connection_name=connection_name,
            username=session["username"],
            establishment=int(session.get("establishment", 1)),
        )
    finally:
        progress_connection.close()
