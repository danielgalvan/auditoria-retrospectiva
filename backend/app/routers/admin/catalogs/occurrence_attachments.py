"""Rotas para anexos do catálogo de ocorrências."""

from fastapi import APIRouter, Depends, HTTPException, Path, Query

from app.routers.attachments.responses import (
    attachment_download_response,
    attachment_preview_response,
)
from app.security.catalog_access import require_profile_catalog_access
from app.services.admin.catalogs.occurrence_attachments import (
    get_occurrence_attachment_path,
    get_occurrence_attachments,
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

router = APIRouter()


@router.get("/{occurrence_sequence}/attachments")
def get_occurrence_attachments_route(
    occurrence_sequence: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        return get_occurrence_attachments(db_connection, occurrence_sequence)
    finally:
        db_connection.close()


@router.get("/{occurrence_sequence}/attachments/{attachment_sequence}/content")
def get_occurrence_attachment_content_route(
    occurrence_sequence: int = Path(..., gt=0),
    attachment_sequence: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        storage_path = get_occurrence_attachment_path(
            db_connection, occurrence_sequence, attachment_sequence
        )
    finally:
        db_connection.close()
    if not storage_path:
        raise HTTPException(status_code=404, detail="Anexo não encontrado nesta ocorrência.")

    content, media_type = get_tasy_attachment(connection, session, storage_path)
    file_name = get_attachment_file_name(storage_path)
    record_audit_event(
        connection,
        session,
        category="ACCESS",
        action="occurrence_attachment_previewed",
        outcome="SUCCEEDED",
        source="BACKEND",
        resource_type="OCCURRENCE_ATTACHMENT",
        resource_id=attachment_sequence,
        http_method="GET",
        endpoint="/occurrence-catalogs/{occurrence_sequence}/attachments/{attachment_sequence}/content",
        http_status=200,
    )
    return attachment_preview_response(content, media_type, file_name)


@router.get("/{occurrence_sequence}/attachments/{attachment_sequence}/download")
def download_occurrence_attachment_route(
    occurrence_sequence: int = Path(..., gt=0),
    attachment_sequence: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        storage_path = get_occurrence_attachment_path(
            db_connection, occurrence_sequence, attachment_sequence
        )
    finally:
        db_connection.close()
    if not storage_path:
        raise HTTPException(status_code=404, detail="Anexo não encontrado nesta ocorrência.")

    content, file_name = download_tasy_attachment(connection, session, storage_path)
    record_audit_event(
        connection,
        session,
        category="ACCESS",
        action="occurrence_attachment_downloaded",
        outcome="SUCCEEDED",
        source="BACKEND",
        resource_type="OCCURRENCE_ATTACHMENT",
        resource_id=attachment_sequence,
        http_method="GET",
        endpoint="/occurrence-catalogs/{occurrence_sequence}/attachments/{attachment_sequence}/download",
        http_status=200,
    )
    return attachment_download_response(content, file_name)
