"""Rotas de consulta de mensagens internas e seus destinatários."""

from fastapi import APIRouter, Depends, HTTPException, Query

from app.security.audit_permissions import ensure_audit_route_editable
from app.security.session import require_authenticated_connection
from app.services.messages.internal.internal_audit_message_errors import InternalAuditMessageAccessError
from app.services.messages.internal.internal_audit_messages_queries import (
    get_internal_audit_message_groups,
    get_internal_audit_message_notification_counts,
    get_internal_audit_message_recipients,
    get_internal_audit_message_users,
    get_internal_audit_messages,
)
from app.services.auth.session.user_connection import get_user_connection

router = APIRouter()


@router.get("/{analysis_sequence}/internal-messages")
def get_messages(
    analysis_sequence: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        return get_internal_audit_messages(
            db_connection, analysis_sequence, session["username"]
        )
    finally:
        db_connection.close()


@router.get("/{analysis_sequence}/internal-messages/pending-count")
def get_pending_count(
    analysis_sequence: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        return get_internal_audit_message_notification_counts(
            db_connection, analysis_sequence, session["username"]
        )
    finally:
        db_connection.close()


@router.get("/{analysis_sequence}/internal-messages/recipient-groups")
def get_recipient_groups(
    analysis_sequence: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        ensure_audit_route_editable(db_connection, analysis_sequence, session)
        try:
            return get_internal_audit_message_groups(
                db_connection, analysis_sequence, session["username"]
            )
        except InternalAuditMessageAccessError as error:
            raise HTTPException(status_code=403, detail=str(error)) from error
    finally:
        db_connection.close()


@router.get("/{analysis_sequence}/internal-messages/recipient-users")
def get_recipient_users(
    analysis_sequence: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        ensure_audit_route_editable(db_connection, analysis_sequence, session)
        try:
            return get_internal_audit_message_users(
                db_connection, analysis_sequence, session["username"]
            )
        except InternalAuditMessageAccessError as error:
            raise HTTPException(status_code=403, detail=str(error)) from error
    finally:
        db_connection.close()


@router.get("/{analysis_sequence}/internal-messages/{sequence}/recipients")
def get_message_recipients(
    analysis_sequence: int,
    sequence: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        try:
            return get_internal_audit_message_recipients(
                db_connection, analysis_sequence, sequence, session["username"]
            )
        except ValueError as error:
            raise HTTPException(status_code=403, detail=str(error)) from error
    finally:
        db_connection.close()
