from fastapi import APIRouter, Depends, HTTPException, Query

from app.security.session import require_authenticated_connection
from app.schemas.audits import AuditedCidPayload
from app.security.audit_permissions import ensure_audit_route_editable
from app.services.account_cid_data import (
    get_account_cid,
    search_cids,
    update_account_audited_cid,
)
from app.services.account_honoraria_data import get_account_honoraria
from app.services.user_connection import get_user_connection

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
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Consulta o CID principal da conta selecionada."""
    db_connection = get_user_connection(connection, session)
    try:
        cid = get_account_cid(db_connection, audit_number, nr_seq_conta)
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
    nr_seq_conta: int = Query(...),
    nr_id_transacao: int = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Retorna os pagamentos profissionais da conta."""
    db_connection = get_user_connection(connection, session)
    try:
        return {
            "items": get_account_honoraria(
                db_connection, audit_number, nr_id_transacao, nr_seq_conta
            )
        }
    finally:
        db_connection.close()


@router.patch("/{audit_number}/audited-cid")
def update_audited_cid(
    audit_number: int,
    payload: AuditedCidPayload,
    nr_seq_conta: int = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Atualiza o CID auditado, respeitando a editabilidade da análise."""
    db_connection = get_user_connection(connection, session)
    try:
        ensure_audit_route_editable(db_connection, audit_number, session)
        update_account_audited_cid(
            db_connection,
            audit_number,
            nr_seq_conta,
            payload.cid.strip().upper(),
            session["username"],
        )
        account_cid = get_account_cid(db_connection, audit_number, nr_seq_conta)
        if account_cid is None:
            raise HTTPException(
                status_code=404, detail="Conta não encontrada para a auditoria"
            )
        return {"auditedCid": account_cid["auditedCid"]}
    finally:
        db_connection.close()
