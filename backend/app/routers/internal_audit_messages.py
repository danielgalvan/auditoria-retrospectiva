from fastapi import APIRouter, Depends, HTTPException, Query

from app.security.session import require_authenticated_connection
from app.schemas.internal_audit_messages import (
    InternalAuditMessagePayload,
    InternalAuditMessageReleasePayload,
)
from app.services.internal_audit_message_errors import (
    InternalAuditMessageAccessError,
    NoEligibleMessageRecipientsError,
)
from app.services.internal_audit_messages_commands import (
    cancel_internal_audit_message,
    confirm_internal_audit_message_read,
    create_internal_audit_message,
    replace_internal_audit_message,
    release_internal_audit_message,
    update_internal_audit_message,
)
from app.services.internal_audit_messages_queries import (
    get_internal_audit_message_groups,
    get_internal_audit_message_pending_count,
    get_internal_audit_message_recipients,
    get_internal_audit_message_users,
    get_internal_audit_messages,
)
from app.security.audit_permissions import ensure_audit_route_editable
from app.services.user_connection import get_user_connection
from app.services.audit_event_logging import record_audit_event

router = APIRouter(
    prefix="/analyses",
    tags=["Análises"],
    dependencies=[Depends(require_authenticated_connection)],
)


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
        return {
            "pendingCount": get_internal_audit_message_pending_count(
                db_connection, analysis_sequence, session["username"]
            )
        }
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


@router.post("/{analysis_sequence}/internal-messages")
def create_message(
    analysis_sequence: int,
    payload: InternalAuditMessagePayload,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        ensure_audit_route_editable(db_connection, analysis_sequence, session)
        sequence = create_internal_audit_message(
            db_connection,
            analysis_sequence,
            payload.message,
            session["username"],
        )
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="message_created",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="INTERNAL_MESSAGE",
            resource_id=sequence,
            http_method="POST",
            endpoint="/analyses/{analysis_sequence}/internal-messages",
            http_status=200,
        )
        return {"sequence": sequence, "released": False}
    finally:
        db_connection.close()


@router.put("/{analysis_sequence}/internal-messages/{sequence}")
def update_message(
    analysis_sequence: int,
    sequence: int,
    payload: InternalAuditMessagePayload,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        ensure_audit_route_editable(db_connection, analysis_sequence, session)
        try:
            update_internal_audit_message(
                db_connection,
                analysis_sequence,
                sequence,
                payload.message,
                session["username"],
            )
        except ValueError as error:
            raise HTTPException(status_code=403, detail=str(error)) from error
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="message_updated",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="INTERNAL_MESSAGE",
            resource_id=sequence,
            http_method="PUT",
            endpoint="/analyses/{analysis_sequence}/internal-messages/{sequence}",
            http_status=200,
            details={"changed_fields": ["message_text"]},
        )
        return {"sequence": sequence, "updated": True}
    finally:
        db_connection.close()


@router.post("/{analysis_sequence}/internal-messages/{sequence}/replace")
def replace_message(
    analysis_sequence: int,
    sequence: int,
    payload: InternalAuditMessagePayload,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        ensure_audit_route_editable(db_connection, analysis_sequence, session)
        try:
            new_sequence = replace_internal_audit_message(
                db_connection,
                analysis_sequence,
                sequence,
                payload.message,
                session["username"],
            )
        except ValueError as error:
            raise HTTPException(status_code=403, detail=str(error)) from error
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="message_replaced",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="INTERNAL_MESSAGE",
            resource_id=new_sequence,
            http_method="POST",
            endpoint="/analyses/{analysis_sequence}/internal-messages/{sequence}/replace",
            http_status=200,
            details={"previous_code": sequence, "new_code": new_sequence},
        )
        return {
            "replacedSequence": sequence,
            "sequence": new_sequence,
            "released": False,
        }
    finally:
        db_connection.close()


@router.post("/{analysis_sequence}/internal-messages/{sequence}/release")
def release_message(
    analysis_sequence: int,
    sequence: int,
    payload: InternalAuditMessageReleasePayload = InternalAuditMessageReleasePayload(),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        ensure_audit_route_editable(db_connection, analysis_sequence, session)
        try:
            release_internal_audit_message(
                db_connection,
                analysis_sequence,
                sequence,
                session["username"],
                payload.group_id if payload.recipient_type == "group" else None,
                payload.username if payload.recipient_type == "user" else None,
            )
        except NoEligibleMessageRecipientsError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
        except ValueError as error:
            raise HTTPException(status_code=403, detail=str(error)) from error
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="message_released",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="INTERNAL_MESSAGE",
            resource_id=sequence,
            http_method="POST",
            endpoint="/analyses/{analysis_sequence}/internal-messages/{sequence}/release",
            http_status=200,
        )
        return {"sequence": sequence, "released": True}
    finally:
        db_connection.close()


@router.post("/{analysis_sequence}/internal-messages/{sequence}/cancel")
def cancel_message(
    analysis_sequence: int,
    sequence: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        ensure_audit_route_editable(db_connection, analysis_sequence, session)
        try:
            cancel_internal_audit_message(
                db_connection, analysis_sequence, sequence, session["username"]
            )
        except ValueError as error:
            raise HTTPException(status_code=403, detail=str(error)) from error
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="message_cancelled",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="INTERNAL_MESSAGE",
            resource_id=sequence,
            http_method="POST",
            endpoint="/analyses/{analysis_sequence}/internal-messages/{sequence}/cancel",
            http_status=200,
        )
        return {"cancelled": True, "sequence": sequence}
    finally:
        db_connection.close()


@router.post("/{analysis_sequence}/internal-messages/{sequence}/read")
def confirm_message_read(
    analysis_sequence: int,
    sequence: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        try:
            confirm_internal_audit_message_read(
                db_connection, analysis_sequence, sequence, session["username"]
            )
        except ValueError as error:
            raise HTTPException(status_code=403, detail=str(error)) from error
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="message_read_confirmed",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="INTERNAL_MESSAGE",
            resource_id=sequence,
            http_method="POST",
            endpoint="/analyses/{analysis_sequence}/internal-messages/{sequence}/read",
            http_status=200,
        )
        return {"sequence": sequence, "read": True}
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
