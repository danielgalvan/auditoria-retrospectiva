from fastapi import APIRouter, Depends, HTTPException, Query, Response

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
from app.services.audit.items.second_consultation_access import (
    get_second_consultation_edit_access,
)
from app.services.auth.session.user_connection import managed_user_connection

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
    with managed_user_connection(connection, session) as db_connection:
        return search_cids(db_connection, term)


@router.get("/{audit_number}/account-cid")
def get_audit_account_cid(
    audit_number: int,
    nr_seq_conta: int = Query(...),
    nr_id_transacao: int = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Consulta o CID principal materializado pelo Tasy para a conta."""
    with managed_user_connection(connection, session) as db_connection:
        cid = get_account_cid(
            db_connection, audit_number, nr_id_transacao, nr_seq_conta
        )
        if not cid:
            return Response(status_code=204)
        return cid


@router.get("/{audit_number}/account-honoraria")
def get_audit_account_honoraria(
    audit_number: int,
    nr_id_transacao: int = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Retorna todos os pagamentos profissionais da análise."""
    with managed_user_connection(connection, session) as db_connection:
        return {
            "items": get_account_honoraria(
                db_connection, audit_number, nr_id_transacao
            )
        }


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
    with managed_user_connection(connection, session) as db_connection:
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


@router.get("/{audit_number}/second-consultation/cid-editability")
def get_second_consultation_cid_editability(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Informa se o usuário pode editar CID como auditor de Segunda Consulta."""
    with managed_user_connection(connection, session) as db_connection:
        return get_second_consultation_edit_access(
            db_connection, audit_number, connection, session, "alterar o CID"
        )


@router.patch(
    "/{audit_number}/second-consultation/audited-cid",
    dependencies=[Depends(require_audit_edit_access)],
)
def update_second_consultation_audited_cid(
    audit_number: int,
    payload: AuditedCidPayload,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Grava CID por pertencimento ao grupo S, sem exigir responsável individual."""
    with managed_user_connection(connection, session) as db_connection:
        access = get_second_consultation_edit_access(
            db_connection, audit_number, connection, session, "alterar o CID"
        )
        if not access["canEdit"]:
            raise HTTPException(
                status_code=int(access["httpStatus"]),
                detail=str(access["message"]),
            )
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
