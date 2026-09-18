from fastapi import APIRouter, Depends, HTTPException, Query

from app.security.session import require_authenticated_connection
from app.services.audit_technical_data import get_audit_technical_data
from app.services.user_connection import get_user_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


@router.get("/{audit_number}/technical-data")
def get_audit_technical_details(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Carrega o contexto técnico da auditoria para a transação pesquisada."""
    db_connection = get_user_connection(connection, session)
    try:
        transaction_id = session.get("audit_search_transaction_id")
        if transaction_id is None:
            raise HTTPException(
                status_code=409,
                detail="Execute uma pesquisa antes de abrir os detalhes da auditoria.",
            )
        data = get_audit_technical_data(db_connection, audit_number, transaction_id)
        if data is None:
            raise HTTPException(
                status_code=404, detail="Dados técnicos não encontrados para a análise"
            )
        return data
    finally:
        db_connection.close()
