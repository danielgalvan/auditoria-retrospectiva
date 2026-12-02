"""Endpoints do lote independente de decisões da Segunda Consulta."""

import logging
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.schemas.audit.second_consultation_batch import (
    SecondConsultationBatchPayload,
)
from app.security.auditor_roles import require_profile_edit_access
from app.security.session import require_authenticated_connection
from app.services.audit.items.second_consultation_batch import (
    preflight_second_consultation_batch,
    select_second_consultation_batch_targets,
    validate_second_consultation_batch_motive,
)
from app.services.audit.items.second_consultation_batch_jobs import (
    start_second_consultation_batch,
)
from app.services.audit.items.second_consultation_batch_progress import (
    get_second_consultation_batch_progress,
)
from app.services.audit.listing.audit_search_session import get_cached_search
from app.services.auth.session.user_connection import managed_user_connection
from app.services.observability.audit_event_logging import record_audit_event


router = APIRouter(
    prefix="/audits/second-consultation",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)
_LOGGER = logging.getLogger(__name__)


def _prepare_second_consultation_batch(
    payload: SecondConsultationBatchPayload,
    connection: str,
    session: dict,
) -> tuple[dict[int, list[dict]], list[tuple[int, int, list[dict]]], list[dict]]:
    cached_search = get_cached_search(
        session,
        payload.search_id,
        expected_group_role="S",
    )
    audits = cached_search.get("audits")
    if audits is None:
        raise HTTPException(
            status_code=409,
            detail="A pesquisa expirou. Execute a pesquisa novamente.",
        )

    with managed_user_connection(connection, session) as db_connection:
        targets = select_second_consultation_batch_targets(
            db_connection, audits, payload.scope
        )
        eligible, preflight_results = preflight_second_consultation_batch(
            db_connection,
            targets=targets,
            session=session,
        )
        if eligible:
            validate_second_consultation_batch_motive(
                db_connection, payload.decision, int(session.get("establishment", 1))
            )
    return targets, eligible, preflight_results


@router.post(
    "/batch/preview",
    dependencies=[Depends(require_profile_edit_access)],
)
def preview_second_consultation_batch_route(
    payload: SecondConsultationBatchPayload,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Calcula quantas guias continuam pendentes, sem alterar os itens."""
    try:
        _, eligible, preflight_results = _prepare_second_consultation_batch(
            payload,
            connection,
            session,
        )
        return {
            "pendingGuideCount": sum(len(guides) for _, _, guides in eligible),
            "pendingAnalysisCount": len(eligible),
            "excludedAnalysisCount": len(preflight_results),
        }
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    except HTTPException:
        raise
    except Exception as error:
        _LOGGER.exception(
            "Falha ao preparar prévia do lote da Segunda Consulta: decisão=%s conjunto=%s",
            payload.decision,
            payload.scope,
        )
        raise HTTPException(
            status_code=502,
            detail="Não foi possível calcular as guias pendentes do lote.",
        ) from error


@router.post(
    "/batch",
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(require_profile_edit_access)],
)
def start_second_consultation_batch_route(
    payload: SecondConsultationBatchPayload,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Valida motivos e pendências, e agenda uma tarefa por análise."""
    try:
        targets, eligible, preflight_results = _prepare_second_consultation_batch(
            payload,
            connection,
            session,
        )
        pending_guide_count = sum(len(guides) for _, _, guides in eligible)
        if (
            payload.expected_pending_guide_count is not None
            and pending_guide_count != payload.expected_pending_guide_count
        ):
            raise HTTPException(
                status_code=409,
                detail=(
                    "A quantidade de guias pendentes mudou desde a confirmação. "
                    "Confira novamente antes de executar o lote."
                ),
            )

        result = start_second_consultation_batch(
            connection_name=connection,
            session=session,
            scope=payload.scope,
            decision=payload.decision,
            targets=targets,
            eligible=eligible,
            preflight_results=preflight_results,
        )
        try:
            record_audit_event(
                connection,
                session,
                category="CHANGE",
                action=f"second_consultation_batch_{payload.decision}_{payload.scope}",
                outcome=(
                    "STARTED"
                    if result["status"] == "running"
                    else "PARTIAL"
                    if result["failedCount"] and result["succeededCount"]
                    else "FAILED"
                    if result["failedCount"]
                    else "SUCCEEDED"
                ),
                source="BACKEND",
                resource_type="SECOND_CONSULTATION_BATCH",
                resource_id=result["batchId"],
                http_method="POST",
                endpoint="/audits/second-consultation/batch",
                http_status=status.HTTP_202_ACCEPTED,
                details={
                    "decision": payload.decision,
                    "scope": payload.scope,
                    "analysis_count": result["totalAnalyses"],
                    "pending_analysis_count": result["pendingAnalyses"],
                    "pending_guide_count": result["pendingGuideCount"],
                },
            )
        except Exception:
            _LOGGER.exception(
                "Não foi possível registrar o início do lote da Segunda Consulta %s.",
                result["batchId"],
            )
        return {"accepted": True, **result}
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    except HTTPException:
        raise
    except Exception as error:
        _LOGGER.exception(
            "Falha ao iniciar lote da Segunda Consulta: decisão=%s conjunto=%s",
            payload.decision,
            payload.scope,
        )
        raise HTTPException(
            status_code=502,
            detail="Não foi possível iniciar o lote da Segunda Consulta.",
        ) from error


@router.get("/batch/{batch_id}")
def get_second_consultation_batch_route(
    batch_id: UUID,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Retorna progresso e falhas do lote da Segunda Consulta."""
    with managed_user_connection(connection, session) as db_connection:
        return get_second_consultation_batch_progress(
            db_connection,
            str(batch_id),
            connection_name=connection,
            username=session["username"],
            establishment=int(session.get("establishment", 1)),
        )
