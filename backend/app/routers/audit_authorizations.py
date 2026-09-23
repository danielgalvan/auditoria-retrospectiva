from fastapi import APIRouter, Depends, HTTPException, Query

from app.security.session import require_authenticated_connection
from app.services.audit_authorizations_data import (
    get_account_guide_number,
    get_audit_authorizations,
)
from app.services.user_connection import get_user_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


@router.get("/{audit_number}/authorizations")
def get_authorizations(
    audit_number: int,
    nr_seq_guia: int | None = Query(None),
    nr_seq_conta: int | None = Query(None),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Consulta autorizações da guia informada ou materializada na conta."""
    db_connection = get_user_connection(connection, session)
    try:
        guide_number = nr_seq_guia or (
            get_account_guide_number(db_connection, audit_number, nr_seq_conta)
            if nr_seq_conta is not None
            else None
        )
        if guide_number is None:
            raise HTTPException(
                status_code=404, detail="Guia não encontrada para a conta selecionada"
            )
        return get_audit_authorizations(db_connection, guide_number)
    finally:
        db_connection.close()
