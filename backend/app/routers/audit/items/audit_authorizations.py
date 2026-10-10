from fastapi import APIRouter, Depends, Query

from app.security.session import require_authenticated_connection
from app.services.audit.context.audit_authorizations_data import get_audit_authorizations
from app.services.auth.session.user_connection import get_user_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


@router.get("/{audit_number}/authorizations")
def get_authorizations(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Consulta todas as autorizações vinculadas à análise."""
    db_connection = get_user_connection(connection, session)
    try:
        return get_audit_authorizations(db_connection, audit_number)
    finally:
        db_connection.close()
