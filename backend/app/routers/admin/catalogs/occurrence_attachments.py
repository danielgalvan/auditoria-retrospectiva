"""Rotas de consulta e gerenciamento dos anexos do catálogo de ocorrências."""

from datetime import date

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Path,
    Query,
    UploadFile,
)

from app.routers.attachments.responses import (
    attachment_download_response,
    attachment_preview_response,
)
from app.security.catalog_access import require_profile_catalog_access
from app.services.admin.catalogs.occurrence_attachment_workflow import (
    OccurrenceAttachmentWorkflowDependencies,
    add_occurrence_attachment as add_attachment_workflow,
    delete_occurrence_attachment as delete_attachment_workflow,
    update_occurrence_attachment as update_attachment_workflow,
)
from app.services.admin.catalogs.occurrence_attachments import (
    delete_occurrence_attachment as delete_occurrence_attachment_record,
    get_occurrence_attachment_path,
    get_occurrence_attachments,
    save_occurrence_attachment,
    update_occurrence_attachment as update_occurrence_attachment_record,
)
from app.services.attachments.metadata.audit_attachments_data import (
    get_attachment_file_name,
)
from app.services.attachments.tasy.tasy_attachment_client import (
    delete_tasy_attachment_file,
    download_tasy_attachment,
    get_tasy_attachment,
    upload_tasy_occurrence_attachment,
)
from app.services.attachments.upload import (
    MAX_ATTACHMENT_UPLOAD_BYTES,
    read_attachment_upload,
)
from app.services.auth.session.user_connection import managed_user_connection
from app.services.observability.audit_event_logging import record_audit_event

router = APIRouter()
update_occurrence_attachment = update_occurrence_attachment_record
delete_occurrence_attachment = delete_occurrence_attachment_record


def _workflow_dependencies() -> OccurrenceAttachmentWorkflowDependencies:
    """Constrói dependências por requisição, mantendo os pontos de substituição da rota."""
    return OccurrenceAttachmentWorkflowDependencies(
        read_upload=_read_upload,
        display_name=_display_name,
        parse_attached_at=_parse_attached_at,
        file_extension=_file_extension,
        try_delete_storage_file=_try_delete_storage_file,
        upload_to_storage=upload_tasy_occurrence_attachment,
        managed_user_connection=managed_user_connection,
        get_attachments=get_occurrence_attachments,
        save_attachment=save_occurrence_attachment,
        update_attachment=update_occurrence_attachment,
        delete_attachment=delete_occurrence_attachment,
        record_audit_event=record_audit_event,
    )


@router.get("/{occurrence_sequence}/attachments")
def get_occurrence_attachments_route(
    occurrence_sequence: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    with managed_user_connection(connection, session) as db_connection:
        return get_occurrence_attachments(db_connection, occurrence_sequence)


@router.post("/{occurrence_sequence}/attachments", status_code=201)
def add_occurrence_attachment_route(
    occurrence_sequence: int = Path(..., gt=0),
    file: UploadFile = File(...),
    display_name: str | None = Form(None),
    attached_at: str | None = Form(None),
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    return add_attachment_workflow(
        occurrence_sequence,
        file,
        display_name,
        attached_at,
        connection,
        session,
        _workflow_dependencies(),
    )


@router.put("/{occurrence_sequence}/attachments/{attachment_sequence}")
def update_occurrence_attachment_route(
    occurrence_sequence: int = Path(..., gt=0),
    attachment_sequence: int = Path(..., gt=0),
    file: UploadFile | None = File(None),
    display_name: str | None = Form(None),
    attached_at: str | None = Form(None),
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    return update_attachment_workflow(
        occurrence_sequence,
        attachment_sequence,
        file,
        display_name,
        attached_at,
        connection,
        session,
        _workflow_dependencies(),
    )


@router.delete("/{occurrence_sequence}/attachments/{attachment_sequence}")
def delete_occurrence_attachment_route(
    occurrence_sequence: int = Path(..., gt=0),
    attachment_sequence: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    return delete_attachment_workflow(
        occurrence_sequence,
        attachment_sequence,
        connection,
        session,
        _workflow_dependencies(),
    )


@router.get("/{occurrence_sequence}/attachments/{attachment_sequence}/content")
def get_occurrence_attachment_content_route(
    occurrence_sequence: int = Path(..., gt=0),
    attachment_sequence: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    with managed_user_connection(connection, session) as db_connection:
        storage_path = get_occurrence_attachment_path(
            db_connection, occurrence_sequence, attachment_sequence
        )
    if not storage_path:
        raise HTTPException(
            status_code=404, detail="Anexo não encontrado nesta ocorrência."
        )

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
    with managed_user_connection(connection, session) as db_connection:
        storage_path = get_occurrence_attachment_path(
            db_connection, occurrence_sequence, attachment_sequence
        )
    if not storage_path:
        raise HTTPException(
            status_code=404, detail="Anexo não encontrado nesta ocorrência."
        )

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


def _read_upload(file: UploadFile) -> tuple[str, bytes]:
    return read_attachment_upload(file, MAX_ATTACHMENT_UPLOAD_BYTES)


def _display_name(value: str | None, fallback: str) -> str:
    name = value if value is not None else fallback
    name = "".join(
        character for character in name if character >= " " and character != "\x7f"
    ).strip()
    if not name:
        raise HTTPException(status_code=422, detail="Informe um nome para o anexo.")
    return name


def _parse_attached_at(value: str | None) -> date | None:
    if value is None:
        return None
    try:
        return date.fromisoformat(value)
    except ValueError as error:
        raise HTTPException(
            status_code=422, detail="Informe uma data válida para o anexo."
        ) from error


def _file_extension(file_name: str | None) -> str:
    return (
        file_name.rsplit(".", 1)[-1].lower() if file_name and "." in file_name else ""
    )


def _try_delete_storage_file(
    connection: str, session: dict, storage_path: str | None
) -> bool:
    if not storage_path:
        return True
    try:
        delete_tasy_attachment_file(connection, session, storage_path)
    except HTTPException:
        return False
    return True
