"""Rotas do cadastro gerencial de critérios de auditoria."""

from fastapi import APIRouter, Depends, HTTPException, Query

from app.schemas.admin.catalogs.audit_criteria import (
    AuditCriterionPayload,
    AuditCriterionStatusPayload,
)
from app.security.auditor_roles import has_management_role
from app.security.session import require_authenticated_connection
from app.services.admin.catalogs.audit_criteria_data import (
    get_available_audit_criteria,
    get_audit_criteria,
    save_audit_criterion,
    search_audit_criterion_procedures,
    set_audit_criterion_active,
)
from app.services.auth.session.user_connection import managed_user_connection

router = APIRouter(prefix="/audit-criteria", tags=["Cadastros"])


def _require_manager(session: dict) -> None:
    if not has_management_role(session):
        raise HTTPException(status_code=403, detail="Somente usuários com papel Gestão podem manter critérios.")


@router.get("")
def list_audit_criteria(
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    _require_manager(session)
    with managed_user_connection(connection, session) as db_connection:
        return get_audit_criteria(db_connection, int(session.get("establishment", 1)))


@router.get("/available")
def list_available_audit_criteria(
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    with managed_user_connection(connection, session) as db_connection:
        return get_available_audit_criteria(
            db_connection, int(session.get("establishment", 1))
        )


@router.get("/procedures")
def search_procedures(
    term: str = Query(..., min_length=2, max_length=100),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    _require_manager(session)
    with managed_user_connection(connection, session) as db_connection:
        return search_audit_criterion_procedures(db_connection, term)


@router.post("")
def create_audit_criterion(
    payload: AuditCriterionPayload,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    _require_manager(session)
    with managed_user_connection(connection, session) as db_connection:
        try:
            sequence = save_audit_criterion(
                db_connection,
                None,
                int(session.get("establishment", 1)),
                payload.model_dump(),
                session["username"],
            )
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
        return {"sequence": sequence, "saved": True}


@router.put("/{sequence}")
def update_audit_criterion(
    sequence: int,
    payload: AuditCriterionPayload,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    _require_manager(session)
    with managed_user_connection(connection, session) as db_connection:
        try:
            saved_sequence = save_audit_criterion(
                db_connection,
                sequence,
                int(session.get("establishment", 1)),
                payload.model_dump(),
                session["username"],
            )
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
        except LookupError as error:
            raise HTTPException(status_code=404, detail=str(error)) from error
        return {"sequence": saved_sequence, "saved": True}


@router.put("/{sequence}/status")
def set_criterion_status(
    sequence: int,
    payload: AuditCriterionStatusPayload,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    _require_manager(session)
    with managed_user_connection(connection, session) as db_connection:
        try:
            set_audit_criterion_active(
                db_connection,
                sequence,
                int(session.get("establishment", 1)),
                payload.active,
                session["username"],
            )
        except ValueError as error:
            raise HTTPException(status_code=404, detail=str(error)) from error
        return {"sequence": sequence, "active": payload.active}
