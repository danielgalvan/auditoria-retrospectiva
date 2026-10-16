from fastapi import APIRouter, Depends, HTTPException, Query

from app.security.session import require_authenticated_connection
from app.security.auditor_roles import require_audit_edit_access
from app.schemas.audit.audits import AuditedCidPayload
from app.security.audit_permissions import ensure_audit_route_editable
from app.services.audit.items.account_cid_data import (
    get_account_cid,
    search_cids,
    update_account_audited_cid,
)
from app.services.audit.items.account_honoraria_data import get_account_honoraria
from app.services.auth.session.user_connection import get_user_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


@router.get("/cid-search")
def search_account_cids(
    term: str = Query(..., min_length=2, max_length=120),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Pesquisa códigos CID para a conta auditada."""
    db_connection = get_user_connection(connection, session)
    try:
        return search_cids(db_connection, term)
    finally:
        db_connection.close()


@router.get("/{audit_number}/account-cid")
def get_audit_account_cid(
    audit_number: int,
    nr_seq_conta: int = Query(...),
    nr_id_transacao: int = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Consulta o CID principal materializado pelo Tasy para a conta."""
    db_connection = get_user_connection(connection, session)
    try:
        cid = get_account_cid(
            db_connection, audit_number, nr_id_transacao, nr_seq_conta
        )
        if not cid:
            raise HTTPException(
                status_code=404, detail="CID principal não encontrado para a conta"
            )
        return cid
    finally:
        db_connection.close()


@router.get("/{audit_number}/account-honoraria")
def get_audit_account_honoraria(
    audit_number: int,
    nr_id_transacao: int = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Retorna todos os pagamentos profissionais da análise."""
    db_connection = get_user_connection(connection, session)
    try:
        return {
            "items": get_account_honoraria(
                db_connection, audit_number, nr_id_transacao
            )
        }
    finally:
        db_connection.close()


@router.patch(
    "/{audit_number}/audited-cid",
    dependencies=[Depends(require_audit_edit_access)],
)
def update_audited_cid(
    audit_number: int,
    payload: AuditedCidPayload,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Atualiza o CID auditado no escopo da análise."""
    db_connection = get_user_connection(connection, session)
    try:
        ensure_audit_route_editable(db_connection, audit_number, session)
        try:
            return update_account_audited_cid(
                db_connection,
                audit_number,
                payload.cid.strip().upper(),
                session["username"],
                payload.position,
            )
        except ValueError as error:
            raise HTTPException(status_code=409, detail=str(error)) from error
    finally:
        db_connection.close()
