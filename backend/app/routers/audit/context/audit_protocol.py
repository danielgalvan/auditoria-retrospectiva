from fastapi import APIRouter, Depends, HTTPException, Query

from app.security.session import require_authenticated_connection
from app.services.audit.audit_protocol_data import (
    get_account_protocol_number,
    get_audit_protocol,
    get_audit_protocols,
)
from app.services.auth.session.user_connection import get_user_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


@router.get("/{audit_number}/protocols")
def get_protocols(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Consulta os protocolos distintos vinculados à análise."""
    db_connection = get_user_connection(connection, session)
    try:
        return get_audit_protocols(db_connection, audit_number)
    finally:
        db_connection.close()


@router.get("/{audit_number}/protocol")
def get_protocol(
    audit_number: int,
    nr_seq_protocolo: int | None = Query(None),
    nr_seq_conta: int | None = Query(None),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Consulta o protocolo selecionado ou associado à conta informada."""
    db_connection = get_user_connection(connection, session)
    try:
        protocol_number = nr_seq_protocolo or (
            get_account_protocol_number(db_connection, audit_number, nr_seq_conta)
            if nr_seq_conta is not None
            else None
        )
        if protocol_number is None:
            raise HTTPException(
                status_code=404,
                detail="Protocolo não encontrado para a conta selecionada",
            )
        protocol = get_audit_protocol(db_connection, protocol_number)
        if protocol is None:
            raise HTTPException(status_code=404, detail="Protocolo não encontrado")
        return protocol
    finally:
        db_connection.close()
