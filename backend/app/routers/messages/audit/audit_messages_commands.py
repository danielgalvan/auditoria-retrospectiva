"""Endpoints de alteração de mensagens entre operadoras."""

from fastapi import APIRouter, Depends, HTTPException, Query

from app.schemas.messages.audit.audit_messages import SentAuditMessagePayload
from app.security.audit_permissions import ensure_audit_route_editable
from app.security.session import require_authenticated_connection
from app.security.auditor_roles import require_audit_edit_access
from app.services.messages.audit.audit_messages_commands import (
    create_sent_audit_message,
    create_sent_response_for_received_message,
    delete_sent_audit_message,
    send_audit_message,
    update_sent_audit_message,
)
from app.services.auth.session.user_connection import get_user_connection
from app.services.observability.audit_event_logging import record_audit_event

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


def _connection(connection, session):
    return get_user_connection(connection, session)


@router.put(
    "/{audit_number}/messages/sent/{sequence}",
    dependencies=[Depends(require_audit_edit_access)],
)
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
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="message_updated",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="OPERATOR_MESSAGE",
            resource_id=sequence,
            http_method="PUT",
            endpoint="/audits/{audit_number}/messages/sent/{sequence}",
            http_status=200,
            details={"changed_fields": ["message_content"]},
        )
        return {"sequence": sequence, **payload.model_dump()}
    finally:
        db_connection.close()


@router.post(
    "/{audit_number}/messages/sent",
    dependencies=[Depends(require_audit_edit_access)],
)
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
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="message_created",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="OPERATOR_MESSAGE",
            resource_id=sequence,
            http_method="POST",
            endpoint="/audits/{audit_number}/messages/sent",
            http_status=200,
        )
        return {"sequence": sequence, "status": "P", **payload.model_dump()}
    finally:
        db_connection.close()


@router.post(
    "/{audit_number}/messages/received/{sequence}/response",
    dependencies=[Depends(require_audit_edit_access)],
)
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
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="message_response_created",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="OPERATOR_MESSAGE",
            resource_id=sequence,
            http_method="POST",
            endpoint="/audits/{audit_number}/messages/received/{sequence}/response",
            http_status=200,
        )
        return {"received_sequence": sequence, "created": True}
    finally:
        db_connection.close()


@router.post(
    "/{audit_number}/messages/sent/{sequence}/send",
    dependencies=[Depends(require_audit_edit_access)],
)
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
            result = send_audit_message(
                db_connection,
                sequence,
                session["username"],
                int(session.get("establishment", 1)),
            )
        except ValueError as error:
            raise HTTPException(status_code=409, detail=str(error)) from error
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="message_released",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="OPERATOR_MESSAGE",
            resource_id=sequence,
            http_method="POST",
            endpoint="/audits/{audit_number}/messages/sent/{sequence}/send",
            http_status=200,
            details={"new_code": result.get("transmission_sequence")},
        )
        return result
    finally:
        db_connection.close()


@router.delete(
    "/{audit_number}/messages/sent/{sequence}",
    dependencies=[Depends(require_audit_edit_access)],
)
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
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="message_cancelled",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="OPERATOR_MESSAGE",
            resource_id=sequence,
            http_method="DELETE",
            endpoint="/audits/{audit_number}/messages/sent/{sequence}",
            http_status=200,
        )
        return {"deleted": True, "sequence": sequence}
    finally:
        db_connection.close()
