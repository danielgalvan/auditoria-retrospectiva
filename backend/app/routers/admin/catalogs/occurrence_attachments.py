"""Rotas para anexos do catálogo de ocorrências."""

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
from app.services.admin.catalogs.occurrence_attachments import (
    delete_occurrence_attachment,
    get_occurrence_attachment_path,
    get_occurrence_attachments,
    save_occurrence_attachment,
    update_occurrence_attachment,
)
from app.services.attachments.metadata.audit_attachments_data import (
    get_attachment_file_name,
)
from app.services.attachments.tasy.tasy_attachment_client import (
    MAX_RESPONSE_BYTES,
    delete_tasy_attachment_file,
    download_tasy_attachment,
    get_tasy_attachment,
    upload_tasy_occurrence_attachment,
)
from app.services.auth.session.user_connection import managed_user_connection
from app.services.observability.audit_event_logging import record_audit_event

router = APIRouter()
MAX_ATTACHMENT_UPLOAD_BYTES = MAX_RESPONSE_BYTES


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
    file_name, content = _read_upload(file)
    safe_display_name = _display_name(display_name, file_name)
    attachment_date = _parse_attached_at(attached_at)
    if attachment_date is None:
        raise HTTPException(status_code=422, detail="Informe a data do anexo.")
    storage_path = upload_tasy_occurrence_attachment(
        connection,
        session,
        file_name,
        file.content_type or "application/octet-stream",
        content,
    )
    try:
        with managed_user_connection(connection, session) as db_connection:
            sequence = save_occurrence_attachment(
                db_connection,
                occurrence_sequence,
                safe_display_name,
                attachment_date,
                storage_path,
                session["username"],
            )
    except LookupError as error:
        _try_delete_storage_file(connection, session, storage_path)
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        _try_delete_storage_file(connection, session, storage_path)
        raise HTTPException(status_code=422, detail=str(error)) from error
    except Exception:
        _try_delete_storage_file(connection, session, storage_path)
        raise

    with managed_user_connection(connection, session) as db_connection:
        attachment = next(
            (
                item
                for item in get_occurrence_attachments(
                    db_connection, occurrence_sequence
                )
                if item["sequence"] == sequence
            ),
            None,
        )
    if attachment is None:
        raise HTTPException(
            status_code=502,
            detail="O Tasy não confirmou a gravação do anexo da ocorrência.",
        )
    record_audit_event(
        connection,
        session,
        category="CHANGE",
        action="occurrence_attachment_added",
        outcome="SUCCEEDED",
        source="BACKEND",
        resource_type="OCCURRENCE_ATTACHMENT",
        resource_id=sequence,
        http_method="POST",
        endpoint="/occurrence-catalogs/{occurrence_sequence}/attachments",
        http_status=201,
        details={"file_extension": _file_extension(file_name)},
    )
    return attachment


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
    if display_name is None and attached_at is None and file is None:
        raise HTTPException(
            status_code=422, detail="Informe ao menos um dado para atualizar."
        )

    file_name = None
    content = None
    content_type = None
    new_storage_path = None
    if file is not None:
        file_name, content = _read_upload(file)
        content_type = file.content_type or "application/octet-stream"
        new_storage_path = upload_tasy_occurrence_attachment(
            connection, session, file_name, content_type, content
        )
    safe_display_name = (
        _display_name(display_name, "") if display_name is not None else None
    )
    attachment_date = _parse_attached_at(attached_at)
    try:
        with managed_user_connection(connection, session) as db_connection:
            previous_storage_path = update_occurrence_attachment(
                db_connection,
                occurrence_sequence,
                attachment_sequence,
                safe_display_name,
                attachment_date,
                new_storage_path,
                session["username"],
            )
    except LookupError as error:
        if new_storage_path:
            _try_delete_storage_file(connection, session, new_storage_path)
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        if new_storage_path:
            _try_delete_storage_file(connection, session, new_storage_path)
        raise HTTPException(status_code=422, detail=str(error)) from error
    except Exception:
        if new_storage_path:
            _try_delete_storage_file(connection, session, new_storage_path)
        raise

    storage_cleanup_pending = bool(
        new_storage_path
        and previous_storage_path
        and previous_storage_path != new_storage_path
        and not _try_delete_storage_file(connection, session, previous_storage_path)
    )

    with managed_user_connection(connection, session) as db_connection:
        updated_attachment = next(
            (
                item
                for item in get_occurrence_attachments(
                    db_connection, occurrence_sequence
                )
                if item["sequence"] == attachment_sequence
            ),
            None,
        )
    if updated_attachment is None or (
        safe_display_name is not None
        and updated_attachment["displayName"] != safe_display_name
    ):
        raise HTTPException(
            status_code=502,
            detail="O Tasy não confirmou a atualização do anexo da ocorrência.",
        )
    record_audit_event(
        connection,
        session,
        category="CHANGE",
        action="occurrence_attachment_updated",
        outcome="SUCCEEDED",
        source="BACKEND",
        resource_type="OCCURRENCE_ATTACHMENT",
        resource_id=attachment_sequence,
        http_method="PUT",
        endpoint="/occurrence-catalogs/{occurrence_sequence}/attachments/{attachment_sequence}",
        http_status=200,
        details={
            **({"file_extension": _file_extension(file_name)} if file_name else {}),
            "storage_cleanup_pending": storage_cleanup_pending,
        },
    )
    return {**updated_attachment, "storageCleanupPending": storage_cleanup_pending}


@router.delete("/{occurrence_sequence}/attachments/{attachment_sequence}")
def delete_occurrence_attachment_route(
    occurrence_sequence: int = Path(..., gt=0),
    attachment_sequence: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    try:
        with managed_user_connection(connection, session) as db_connection:
            storage_path = delete_occurrence_attachment(
                db_connection,
                occurrence_sequence,
                attachment_sequence,
                session["username"],
            )
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    storage_cleanup_pending = bool(
        storage_path and not _try_delete_storage_file(connection, session, storage_path)
    )
    with managed_user_connection(connection, session) as verification_connection:
        attachment_remains = any(
            item["sequence"] == attachment_sequence
            for item in get_occurrence_attachments(
                verification_connection, occurrence_sequence
            )
        )
    if attachment_remains:
        raise HTTPException(
            status_code=502,
            detail="O Tasy não confirmou a exclusão do registro do anexo.",
        )
    record_audit_event(
        connection,
        session,
        category="CHANGE",
        action="occurrence_attachment_deleted",
        outcome="SUCCEEDED",
        source="BACKEND",
        resource_type="OCCURRENCE_ATTACHMENT",
        resource_id=attachment_sequence,
        http_method="DELETE",
        endpoint="/occurrence-catalogs/{occurrence_sequence}/attachments/{attachment_sequence}",
        http_status=200,
        details={"storage_cleanup_pending": storage_cleanup_pending},
    )
    return {"deleted": True, "storageCleanupPending": storage_cleanup_pending}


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
    file_name = (file.filename or "").replace("\\", "/").rsplit("/", 1)[-1]
    file_name = "".join(
        character for character in file_name if character >= " " and character != "\x7f"
    ).strip()[:255]
    if not file_name:
        raise HTTPException(status_code=422, detail="Selecione um arquivo válido.")
    content = file.file.read(MAX_ATTACHMENT_UPLOAD_BYTES + 1)
    if not content:
        raise HTTPException(status_code=422, detail="O arquivo selecionado está vazio.")
    if len(content) > MAX_ATTACHMENT_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413, detail="O arquivo excede o limite de 25 MB."
        )
    return file_name, content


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
