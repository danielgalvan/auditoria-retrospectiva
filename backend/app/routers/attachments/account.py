"""Rotas somente de leitura para anexos das contas de uma análise."""

from fastapi import APIRouter, Depends, HTTPException, Query

from app.security.session import require_authenticated_connection
from app.services.attachments.metadata.account_attachments_data import (
    get_account_attachment_path,
    get_account_attachments,
)
from app.services.attachments.metadata.audit_attachments_data import (
    get_attachment_file_name,
)
from app.services.attachments.tasy.tasy_attachment_client import (
    download_tasy_attachment,
    get_tasy_attachment,
)
from app.services.auth.session.user_connection import get_user_connection
from app.services.observability.audit_event_logging import record_audit_event
from app.routers.attachments.responses import (
    attachment_download_response,
    attachment_preview_response,
)

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


@router.get("/{audit_number}/account-attachments")
def list_account_attachments(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Lista os anexos das contas vinculadas à análise selecionada."""
    db_connection = get_user_connection(connection, session)
    try:
        return get_account_attachments(db_connection, audit_number)
    finally:
        db_connection.close()


@router.get("/{audit_number}/account-attachments/{attachment_sequence}/content")
def get_account_attachment_content(
    audit_number: int,
    attachment_sequence: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Obtém um anexo de conta somente se pertencer à análise solicitada."""
    db_connection = get_user_connection(connection, session)
    try:
        storage_path = get_account_attachment_path(
            db_connection, audit_number, attachment_sequence
        )
    finally:
        db_connection.close()
    if not storage_path:
        raise HTTPException(
            status_code=404, detail="Anexo não encontrado nas contas desta análise."
        )

    content, media_type = get_tasy_attachment(connection, session, storage_path)
    original_file_name = get_attachment_file_name(storage_path)
    file_extension = (
        original_file_name.rsplit(".", 1)[-1].lower()
        if "." in original_file_name
        else ""
    )
    record_audit_event(
        connection,
        session,
        category="ACCESS",
        action="account_attachment_previewed",
        outcome="SUCCEEDED",
        source="BACKEND",
        resource_type="ATTACHMENT",
        resource_id=attachment_sequence,
        http_method="GET",
        endpoint="/audits/{audit_number}/account-attachments/{attachment_sequence}/content",
        http_status=200,
        details={"file_extension": file_extension} if file_extension else None,
    )
    return attachment_preview_response(content, media_type, original_file_name)


@router.get("/{audit_number}/account-attachments/{attachment_sequence}/download")
def download_account_attachment(
    audit_number: int,
    attachment_sequence: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Baixa um anexo de conta somente se pertencer à análise solicitada."""
    db_connection = get_user_connection(connection, session)
    try:
        storage_path = get_account_attachment_path(
            db_connection, audit_number, attachment_sequence
        )
    finally:
        db_connection.close()
    if not storage_path:
        raise HTTPException(
            status_code=404, detail="Anexo não encontrado nas contas desta análise."
        )

    content, file_name = download_tasy_attachment(connection, session, storage_path)
    file_extension = file_name.rsplit(".", 1)[-1].lower() if "." in file_name else ""
    record_audit_event(
        connection,
        session,
        category="ACCESS",
        action="account_attachment_download_requested",
        outcome="SUCCEEDED",
        source="BACKEND",
        resource_type="ATTACHMENT",
        resource_id=attachment_sequence,
        http_method="GET",
        endpoint="/audits/{audit_number}/account-attachments/{attachment_sequence}/download",
        http_status=200,
        details={"file_extension": file_extension} if file_extension else None,
    )
    return attachment_download_response(content, file_name)
