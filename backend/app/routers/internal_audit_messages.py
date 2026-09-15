from fastapi import APIRouter, Depends, HTTPException, Query

from app.auth import require_authenticated_connection
from app.schemas.internal_audit_messages import InternalAuditMessagePayload
from app.services.internal_audit_messages_data import (
    create_internal_audit_message,
    delete_internal_audit_message,
    get_internal_audit_messages,
    release_internal_audit_message,
    update_internal_audit_message,
)
from app.services.audit_editability import (
    AuditReadOnlyError,
    ensure_audit_editable,
    get_start_analysis_decision,
)
from app.services.user_connection import get_user_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


def _ensure_editable(connection, audit_number, session):
    try:
        ensure_audit_editable(
            connection,
            audit_number,
            session["username"],
            get_start_analysis_decision(session, audit_number),
        )
    except AuditReadOnlyError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error


@router.get("/{audit_number}/internal-messages")
def get_messages(
    audit_number: int,
    nr_seq_conta: int = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        return get_internal_audit_messages(
            db_connection, audit_number, nr_seq_conta, session["username"]
        )
    finally:
        db_connection.close()


@router.post("/{audit_number}/internal-messages")
def create_message(
    audit_number: int,
    payload: InternalAuditMessagePayload,
    nr_seq_conta: int = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        _ensure_editable(db_connection, audit_number, session)
        sequence = create_internal_audit_message(
            db_connection,
            audit_number,
            nr_seq_conta,
            payload.message,
            session["username"],
        )
        return {"sequence": sequence, "released": False}
    finally:
        db_connection.close()


@router.put("/{audit_number}/internal-messages/{sequence}")
def update_message(
    audit_number: int,
    sequence: int,
    payload: InternalAuditMessagePayload,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        _ensure_editable(db_connection, audit_number, session)
        try:
            update_internal_audit_message(
                db_connection,
                audit_number,
                sequence,
                payload.message,
                session["username"],
            )
        except ValueError as error:
            raise HTTPException(status_code=403, detail=str(error)) from error
        return {"sequence": sequence, "updated": True}
    finally:
        db_connection.close()


@router.post("/{audit_number}/internal-messages/{sequence}/release")
def release_message(
    audit_number: int,
    sequence: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        _ensure_editable(db_connection, audit_number, session)
        try:
            release_internal_audit_message(
                db_connection, audit_number, sequence, session["username"]
            )
        except ValueError as error:
            raise HTTPException(status_code=403, detail=str(error)) from error
        return {"sequence": sequence, "released": True}
    finally:
        db_connection.close()


@router.delete("/{audit_number}/internal-messages/{sequence}")
def delete_message(
    audit_number: int,
    sequence: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        _ensure_editable(db_connection, audit_number, session)
        try:
            delete_internal_audit_message(
                db_connection, audit_number, sequence, session["username"]
            )
        except ValueError as error:
            raise HTTPException(status_code=403, detail=str(error)) from error
        return {"deleted": True, "sequence": sequence}
    finally:
        db_connection.close()
