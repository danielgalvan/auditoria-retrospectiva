from fastapi import APIRouter, Depends, HTTPException, Query

from app.auth import require_authenticated_connection
from app.schemas.audit_messages import SentAuditMessagePayload
from app.services.audit_message_auditor_types import get_audit_message_auditor_types
from app.services.audit_message_auditors import search_audit_message_auditors
from app.services.audit_message_council_ufs import get_audit_message_council_ufs
from app.services.audit_messages_data import (
    create_sent_audit_message,
    create_sent_response_for_received_message,
    delete_sent_audit_message,
    get_audit_messages,
    get_received_audit_message_logs,
    get_sent_audit_message_logs,
    send_audit_message,
    update_sent_audit_message,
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


@router.get("/message-auditor-types")
def get_message_auditor_types_data(
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        return get_audit_message_auditor_types(db_connection)
    finally:
        db_connection.close()


@router.get("/message-auditors")
def search_message_auditors_data(
    term: str = Query(..., min_length=1),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        return search_audit_message_auditors(db_connection, term)
    finally:
        db_connection.close()


@router.get("/message-council-ufs")
def get_message_council_ufs_data(
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        return get_audit_message_council_ufs(db_connection)
    finally:
        db_connection.close()


@router.get("/{audit_number}/messages")
def get_messages(
    audit_number: int,
    nr_seq_conta: int = Query(...),
    only_selected_account: bool = Query(True),
    direction: str = Query("sent", pattern="^(sent|received)$"),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        return get_audit_messages(
            db_connection, audit_number, nr_seq_conta, only_selected_account, direction
        )
    finally:
        db_connection.close()


@router.put("/{audit_number}/messages/sent/{sequence}")
def update_sent_message(
    audit_number: int,
    sequence: int,
    payload: SentAuditMessagePayload,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        _ensure_editable(db_connection, audit_number, session)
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
    db_connection = get_user_connection(connection, session)
    try:
        _ensure_editable(db_connection, audit_number, session)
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
    db_connection = get_user_connection(connection, session)
    try:
        _ensure_editable(db_connection, audit_number, session)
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
    db_connection = get_user_connection(connection, session)
    try:
        _ensure_editable(db_connection, audit_number, session)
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


@router.get("/{audit_number}/messages/sent/{sequence}/logs")
def get_sent_message_logs(
    audit_number: int,
    sequence: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        return get_sent_audit_message_logs(db_connection, sequence)
    finally:
        db_connection.close()


@router.get("/{audit_number}/messages/received/{sequence}/logs")
def get_received_message_logs(
    audit_number: int,
    sequence: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        return get_received_audit_message_logs(db_connection, sequence)
    finally:
        db_connection.close()


@router.delete("/{audit_number}/messages/sent/{sequence}")
def delete_sent_message(
    audit_number: int,
    sequence: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        _ensure_editable(db_connection, audit_number, session)
        try:
            delete_sent_audit_message(db_connection, sequence)
        except ValueError as error:
            raise HTTPException(status_code=404, detail=str(error)) from error
        return {"deleted": True, "sequence": sequence}
    finally:
        db_connection.close()
