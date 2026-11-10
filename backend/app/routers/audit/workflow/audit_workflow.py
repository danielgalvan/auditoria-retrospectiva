import logging

from fastapi import APIRouter, Depends, HTTPException, Query

from app.errors.http import internal_http_error
from app.security.session import require_authenticated_connection
from app.security.auditor_roles import require_audit_edit_access
from app.services.audit.workflow.audit_editability import clear_start_analysis_decision
from app.services.audit.workflow.audit_editability import (
    get_audit_editability,
)
from app.services.audit.workflow.audit_finalize import finalize_audit
from app.services.audit.workflow.audit_undo_finalize import undo_finalize_audit
from app.services.audit.pending_issues.pending_issue_rules import (
    PendingIssuesPreventFinalization,
)
from app.services.audit.listing.audit_list_data import get_audit_list_data
from app.services.auth.session.user_connection import managed_user_connection
from app.services.observability.audit_event_logging import record_audit_event

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)
_LOGGER = logging.getLogger(__name__)


@router.post(
    "/{audit_number}/finalize-analysis",
    dependencies=[Depends(require_audit_edit_access)],
)
def finalize_audit_analysis(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Finaliza a etapa do grupo responsável pela auditoria."""
    with managed_user_connection(connection, session) as db_connection:
        try:
            editability = get_audit_editability(
                db_connection, audit_number, session.get("username")
            )
            username = (session.get("username") or "").strip()
            if not editability.get("auditGroupSequence") or not editability.get(
                "isResponsible"
            ):
                raise HTTPException(
                    status_code=403,
                    detail="Somente o auditor responsável pode finalizar esta análise.",
                )
            try:
                message = finalize_audit(
                    db_connection,
                    audit_number,
                    int(editability["responsibleGroup"]),
                    username,
                    int(session.get("establishment", 1)),
                )
            except PendingIssuesPreventFinalization as error:
                raise HTTPException(status_code=409, detail=str(error)) from error
            record_audit_event(
                connection,
                session,
                category="CHANGE",
                action="audit_finalized",
                outcome="SUCCEEDED",
                source="BACKEND",
                resource_type="ANALYSIS",
                resource_id=audit_number,
                http_method="POST",
                endpoint="/audits/{audit_number}/finalize-analysis",
                http_status=200,
                details={"new_code": editability.get("responsibleGroup")},
            )
            clear_start_analysis_decision(session, audit_number)
            refreshed = get_audit_list_data(
                db_connection, nr_seq_analise=audit_number, current_username=username
            )
            completed = get_audit_editability(
                db_connection, audit_number, username
            ).get("isFinalized", False)
            return {
                "message": message,
                "audit": refreshed[0] if refreshed else None,
                "processCompleted": bool(completed),
            }
        except HTTPException:
            raise
        except Exception as error:
            _LOGGER.exception(
                "Não foi possível finalizar a análise %s no Tasy", audit_number
            )
            raise HTTPException(
                status_code=502,
                detail="Não foi possível finalizar a análise. Tente novamente; se o problema persistir, acione o suporte.",
            ) from error


@router.post(
    "/{audit_number}/undo-finalize-analysis",
    dependencies=[Depends(require_audit_edit_access)],
)
def undo_finalize_audit_analysis(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Desfaz a finalização registrada pelo usuário na etapa anterior."""
    with managed_user_connection(connection, session) as db_connection:
        try:
            editability = get_audit_editability(
                db_connection, audit_number, session.get("username")
            )
            username = (session.get("username") or "").strip()
            finalized_group_sequence = editability.get("finalizedGroupSequence")
            finalized_group_number = editability.get("finalizedGroupNumber")
            if not finalized_group_sequence or not finalized_group_number:
                raise HTTPException(
                    status_code=403,
                    detail="Você não possui uma finalização desta auditoria para desfazer.",
                )
            undo_finalize_audit(
                db_connection,
                audit_number,
                int(finalized_group_sequence),
                int(finalized_group_number),
                username,
                int(session.get("establishment", 1)),
            )
            record_audit_event(
                connection,
                session,
                category="CHANGE",
                action="audit_finalization_undone",
                outcome="SUCCEEDED",
                source="BACKEND",
                resource_type="ANALYSIS",
                resource_id=audit_number,
                http_method="POST",
                endpoint="/audits/{audit_number}/undo-finalize-analysis",
                http_status=200,
                details={"previous_code": finalized_group_number},
            )
            refreshed = get_audit_list_data(
                db_connection, nr_seq_analise=audit_number, current_username=username
            )
            return {"audit": refreshed[0] if refreshed else None}
        except HTTPException:
            raise
        except Exception as error:
            raise internal_http_error(
                error,
                detail="Não foi possível desfazer a finalização. Atualize a análise e tente novamente.",
                context="Falha ao desfazer a finalização da etapa.",
            ) from error
