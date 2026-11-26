"""Consulta e grava a decisão da ficha de Segunda Consulta."""

from fastapi import APIRouter, Depends, HTTPException, Query

from app.schemas.audit.second_consultation_decisions import (
    SecondConsultationDecisionPayload,
)
from app.security.auditor_roles import require_audit_edit_access
from app.security.session import require_authenticated_connection
from app.services.audit.items.second_consultation_decisions import (
    get_second_consultation_decision,
    save_second_consultation_decision,
)
from app.services.audit.items.second_consultation_access import (
    get_second_consultation_edit_access,
)
from app.services.auth.session.user_connection import managed_user_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


def _ensure_second_consultation_access(
    db_connection, audit_number: int, connection: str, session: dict
) -> None:
    access = get_second_consultation_edit_access(
        db_connection, audit_number, connection, session, "registrar decisões"
    )
    if not access["canEdit"]:
        raise HTTPException(
            status_code=int(access["httpStatus"]), detail=str(access["message"])
        )


@router.get("/{audit_number}/second-consultation/decision")
def get_audit_second_consultation_decision(
    audit_number: int,
    nr_seq_guia: int = Query(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    with managed_user_connection(connection, session) as db_connection:
        _ensure_second_consultation_access(db_connection, audit_number, connection, session)
        return get_second_consultation_decision(db_connection, audit_number, nr_seq_guia)


@router.put(
    "/{audit_number}/second-consultation/decision",
    dependencies=[Depends(require_audit_edit_access)],
)
def save_audit_second_consultation_decision(
    audit_number: int,
    payload: SecondConsultationDecisionPayload,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    with managed_user_connection(connection, session) as db_connection:
        _ensure_second_consultation_access(db_connection, audit_number, connection, session)
        try:
            return save_second_consultation_decision(
                db_connection,
                audit_number,
                payload.nr_seq_guia,
                payload.decision,
                payload.complement,
                session["username"],
            )
        except ValueError as error:
            raise HTTPException(status_code=409, detail=str(error)) from error
