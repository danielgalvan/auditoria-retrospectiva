"""Endpoints de consulta de mensagens entre operadoras."""

from fastapi import APIRouter, Depends, Query

from app.security.session import require_authenticated_connection
from app.services.messages.audit.audit_messages_query import (
    get_audit_messages,
    get_received_audit_message_logs,
    get_sent_audit_message_logs,
)
from app.services.auth.session.user_connection import get_user_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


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
