"""Endpoints de alteração de mensagens entre operadoras."""

from fastapi import APIRouter, Depends, HTTPException, Query

from app.schemas.audit_messages import SentAuditMessagePayload
from app.security.audit_permissions import ensure_audit_route_editable
from app.security.session import require_authenticated_connection
from app.services.audit_messages_commands import (
    create_sent_audit_message,
    create_sent_response_for_received_message,
    delete_sent_audit_message,
    send_audit_message,
    update_sent_audit_message,
)
from app.services.user_connection import get_user_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


def _connection(connection, session):
    return get_user_connection(connection, session)


@router.put("/{audit_number}/messages/sent/{sequence}")
def update_sent_message(
    audit_number: int,
    sequence: int,
    payload: SentAuditMessagePayload,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = _connection(connection, session)
    try:
        ensure_audit_route_editable(db_connection, audit_number, session)
        try:
            update_sent_audit_message(
                db_connection, sequence, payload.model_dump(), session["username"]
            )
        except ValueError as error:
            raise HTTPException(status_code=409, detail=str(error)) from error
        return {"sequence": sequence, **payload.model_dump()}
    finally:
        db_connection.close()


@router.post("/{audit_number}/messages/sent")
def create_sent_message(
    audit_number: int,
    payload: SentAuditMessagePayload,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = _connection(connection, session)
    try:
        ensure_audit_route_editable(db_connection, audit_number, session)
        sequence = create_sent_audit_message(
            db_connection,
            payload.model_dump(),
            session["username"],
            int(session.get("establishment", 1)),
        )
        return {"sequence": sequence, "status": "P", **payload.model_dump()}
    finally:
        db_connection.close()


@router.post("/{audit_number}/messages/received/{sequence}/response")
def create_received_message_response(
    audit_number: int,
    sequence: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = _connection(connection, session)
    try:
        ensure_audit_route_editable(db_connection, audit_number, session)
        create_sent_response_for_received_message(
            db_connection,
            sequence,
            session["username"],
            int(session.get("establishment", 1)),
        )
        return {"received_sequence": sequence, "created": True}
    finally:
        db_connection.close()


@router.post("/{audit_number}/messages/sent/{sequence}/send")
def send_sent_message(
    audit_number: int,
    sequence: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = _connection(connection, session)
    try:
        ensure_audit_route_editable(db_connection, audit_number, session)
        try:
            return send_audit_message(
                db_connection,
                sequence,
                session["username"],
                int(session.get("establishment", 1)),
            )
        except ValueError as error:
            raise HTTPException(status_code=409, detail=str(error)) from error
    finally:
        db_connection.close()


@router.delete("/{audit_number}/messages/sent/{sequence}")
def delete_sent_message(
    audit_number: int,
    sequence: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = _connection(connection, session)
    try:
        ensure_audit_route_editable(db_connection, audit_number, session)
        try:
            delete_sent_audit_message(db_connection, sequence)
        except ValueError as error:
            raise HTTPException(status_code=404, detail=str(error)) from error
        return {"deleted": True, "sequence": sequence}
    finally:
        db_connection.close()
