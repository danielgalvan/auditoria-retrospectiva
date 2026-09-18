from fastapi import APIRouter, Depends, HTTPException, Query

from app.security.session import require_authenticated_connection
from app.services.audit_authorizations_data import (
    get_account_guide_number,
    get_audit_authorizations,
)
from app.services.audit_occurrences_data import (
    activate_audit_occurrences,
    get_audit_occurrences,
)
from app.services.audit_protocol_data import (
    get_account_protocol_number,
    get_audit_protocol,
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
    """Consulta autorizações usando a guia materializada nos itens."""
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


@router.get("/{audit_number}/occurrences")
def get_occurrences(
    audit_number: int,
    nr_seq_conta: int = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Materializa e retorna ocorrências e glosas da conta."""
    db_connection = get_user_connection(connection, session)
    try:
        activate_audit_occurrences(
            db_connection, audit_number, nr_seq_conta, session["username"]
        )
        return {
            "occurrences": get_audit_occurrences(
                db_connection, audit_number, nr_seq_conta
            )
        }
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
    """Consulta o protocolo associado à conta selecionada."""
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
