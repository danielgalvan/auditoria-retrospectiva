from fastapi import APIRouter, Depends, HTTPException, Query

from app.security.session import require_authenticated_connection
from app.services.audit.workflow.audit_editability import get_audit_editability
from app.services.audit.workflow.responsible_groups_data import get_forwarding_groups, get_responsible_groups
from app.services.auth.session.user_connection import get_user_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


@router.get("/responsible-groups")
def get_audit_responsible_groups(
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Retorna os grupos responsáveis disponíveis no estabelecimento atual."""
    db_connection = get_user_connection(connection, session)
    try:
        return get_responsible_groups(db_connection, session.get("establishment", 1))
    finally:
        db_connection.close()


@router.get("/forwarding-groups")
def get_audit_forwarding_groups(
    audit_number: int = Query(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Retorna grupos disponíveis para encaminhamento da auditoria."""
    db_connection = get_user_connection(connection, session)
    try:
        editability = get_audit_editability(
            db_connection, audit_number, session.get("username")
        )
        current_group = editability.get("responsibleGroup")
        if not current_group:
            raise HTTPException(
                status_code=409,
                detail="Não foi possível identificar o grupo atual da auditoria.",
            )
        return get_forwarding_groups(
            db_connection, session.get("establishment", 1), int(current_group)
        )
    finally:
        db_connection.close()
