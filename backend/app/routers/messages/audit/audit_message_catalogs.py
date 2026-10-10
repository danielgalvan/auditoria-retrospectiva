"""Catálogos de apoio às mensagens entre operadoras."""

from fastapi import APIRouter, Depends, Query

from app.security.session import require_authenticated_connection
from app.services.messages.audit.audit_message_auditor_types import get_audit_message_auditor_types
from app.services.messages.audit.audit_message_auditors import search_audit_message_auditors
from app.services.messages.audit.audit_message_council_ufs import get_audit_message_council_ufs
from app.services.auth.session.user_connection import get_user_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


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
