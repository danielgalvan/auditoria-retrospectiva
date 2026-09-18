from fastapi import APIRouter, Depends, Query

from app.security.session import require_authenticated_connection
from app.services.responsible_groups_data import get_responsible_groups
from app.services.user_connection import get_user_connection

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
