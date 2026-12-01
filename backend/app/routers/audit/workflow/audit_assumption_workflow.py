"""Assunção e desvinculação de auditorias pelo auditor responsável."""

from fastapi import APIRouter, Depends, HTTPException, Query

from app.errors.http import internal_http_error
from app.security.session import require_authenticated_connection
from app.security.auditor_roles import require_audit_edit_access
from app.services.audit.workflow.audit_assumption import assume_audit
from app.services.audit.workflow.audit_editability import (
    clear_start_analysis_decision,
    get_audit_editability,
    set_start_analysis_decision,
)
from app.services.audit.listing.audit_list_data import get_audit_list_data
from app.services.audit.workflow.audit_release import release_audit
from app.services.auth.session.user_connection import managed_user_connection
from app.services.observability.audit_event_logging import record_audit_event

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


@router.post(
    "/{audit_number}/start-analysis-decision",
    dependencies=[Depends(require_audit_edit_access)],
)
def save_start_analysis_decision(
    audit_number: int,
    decision: str = Query(..., pattern="^(started|declined)$"),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Assume ou recusa a análise e atualiza a auditoria retornada."""
    with managed_user_connection(connection, session) as db_connection:
        editability = get_audit_editability(
            db_connection, audit_number, session.get("username")
        )
        if not editability["requiresStartConfirmation"]:
            raise HTTPException(
                status_code=409,
                detail="A auditoria não está disponível para assunção pelo seu grupo.",
            )
        assumption = None
        if decision == "started":
            group_number = editability.get("responsibleGroup")
            if group_number is None:
                raise HTTPException(
                    status_code=409,
                    detail="Não foi possível identificar o grupo responsável pela auditoria.",
                )
            assumption = assume_audit(
                db_connection,
                audit_number,
                int(group_number),
                session.get("username", ""),
            )
            record_audit_event(
                connection,
                session,
                category="CHANGE",
                action="audit_assumed",
                outcome="SUCCEEDED",
                source="BACKEND",
                resource_type="ANALYSIS",
                resource_id=audit_number,
                http_method="POST",
                endpoint="/audits/{audit_number}/start-analysis-decision",
                http_status=200,
                details={"new_code": group_number},
            )
            assumptions = dict(session.get("audit_assumption_results", {}))
            assumptions[str(audit_number)] = assumption
            session["audit_assumption_results"] = assumptions
        set_start_analysis_decision(session, audit_number, decision)
        result = get_audit_editability(
            db_connection, audit_number, session.get("username"), decision
        )
        result["assumption"] = assumption
        if assumption is not None:
            refreshed = get_audit_list_data(
                db_connection,
                nr_seq_analise=audit_number,
                current_username=session.get("username"),
            )
            result["audit"] = refreshed[0] if refreshed else None
        return result


@router.delete(
    "/{audit_number}/assumption",
    dependencies=[Depends(require_audit_edit_access)],
)
def release_audit_assumption(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Desvincula o auditor responsável da análise atual."""
    with managed_user_connection(connection, session) as db_connection:
        editability = get_audit_editability(
            db_connection, audit_number, session.get("username")
        )
        username = (session.get("username") or "").strip()
        if (
            not editability.get("auditGroupSequence")
            or not editability.get("isResponsible")
        ):
            raise HTTPException(
                status_code=403,
                detail="Somente o auditor responsável pode se desvincular desta auditoria.",
            )
        try:
            release_audit(
                db_connection,
                int(editability["auditGroupSequence"]),
                username,
                audit_number,
                int(session.get("establishment", 1)),
            )
            record_audit_event(
                connection,
                session,
                category="CHANGE",
                action="audit_assumption_released",
                outcome="SUCCEEDED",
                source="BACKEND",
                resource_type="ANALYSIS",
                resource_id=audit_number,
                http_method="DELETE",
                endpoint="/audits/{audit_number}/assumption",
                http_status=200,
                details={"previous_code": editability.get("responsibleGroup")},
            )
        except Exception as error:
            raise internal_http_error(
                error,
                detail="Não foi possível desvincular-se da auditoria. Atualize a análise e tente novamente.",
                context="Falha ao desvincular auditoria no Tasy.",
            ) from error
        clear_start_analysis_decision(session, audit_number)
        refreshed = get_audit_list_data(
            db_connection, nr_seq_analise=audit_number, current_username=username
        )
        return {"audit": refreshed[0] if refreshed else None}
