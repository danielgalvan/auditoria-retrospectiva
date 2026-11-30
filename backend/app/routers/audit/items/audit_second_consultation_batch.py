"""Endpoints do lote independente de decisões da Segunda Consulta."""

import logging
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.schemas.audit.second_consultation_batch import (
    SecondConsultationBatchPayload,
)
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


def _require_second_consultation_batch_edit_access(
    session: dict = Depends(require_authenticated_connection),
) -> dict:
    """Aplica a regra geral de edição sem consultar o bloqueio do lote genérico."""
    if str(session.get("profile_role") or "").strip().upper() == "V":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="O papel Visualização permite apenas consultar auditorias.",
        )
    return session


@router.post(
    "/batch",
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(_require_second_consultation_batch_edit_access)],
)
def start_second_consultation_batch_route(
    payload: SecondConsultationBatchPayload,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Valida motivos e pendências, e agenda uma tarefa por análise."""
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

    try:
        targets = select_second_consultation_batch_targets(audits, payload.scope)
        with managed_user_connection(connection, session) as db_connection:
            eligible, preflight_results = preflight_second_consultation_batch(
                db_connection,
                targets=targets,
                session=session,
            )
            if eligible:
                validate_second_consultation_batch_motive(
                    db_connection, payload.decision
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
