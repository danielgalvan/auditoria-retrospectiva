from fastapi import APIRouter, Depends, Query

from app.security.session import require_authenticated_connection
from app.security.auditor_roles import require_audit_edit_access
from app.services.audit.workflow.audit_editability import (
    clear_start_analysis_decision,
    get_audit_editability,
    get_start_analysis_decision,
)
from app.services.audit.workflow.audit_access_logging import apply_audit_access_mode
from app.services.auth.session.user_connection import get_user_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


@router.get("/{audit_number}/editability")
def get_editability(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Retorna o estado de edição da auditoria para o usuário atual."""
    db_connection = get_user_connection(connection, session)
    try:
        editability = get_audit_editability(
            db_connection,
            audit_number,
            session.get("username"),
            get_start_analysis_decision(session, audit_number),
        )
        return apply_audit_access_mode(editability, session, audit_number)
    finally:
        db_connection.close()


@router.delete(
    "/{audit_number}/start-analysis-decision",
    status_code=204,
    dependencies=[Depends(require_audit_edit_access)],
)
def clear_saved_start_analysis_decision(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Limpa a decisão para reapresentar a confirmação na próxima abertura."""
    clear_start_analysis_decision(session, audit_number)
