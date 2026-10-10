from fastapi import APIRouter, Depends, Query

from app.security.session import require_authenticated_connection
from app.services.audit.occurrences.audit_discount_reasons_data import get_audit_discount_reasons
from app.services.auth.session.user_connection import get_user_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


@router.get("/discount-reasons")
def get_discount_reasons(
    connection: str = Query(...),
    ie_tipo_motivo: str = Query("N", pattern="^[NS]$"),
    session: dict = Depends(require_authenticated_connection),
):
    """Lista motivos de glosa/liberação com seus pareceres padrão."""
    db_connection = get_user_connection(connection, session)
    try:
        return get_audit_discount_reasons(
            db_connection,
            int(session.get("establishment") or 1),
            motive_type=ie_tipo_motivo,
        )
    finally:
        db_connection.close()
