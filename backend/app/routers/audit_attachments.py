"""Rotas de consulta e visualização de anexos da análise."""

from urllib.parse import quote

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    Query,
    Response,
    UploadFile,
)

from app.security.audit_permissions import ensure_audit_route_editable
from app.security.session import require_authenticated_connection
from app.services.audit_attachments_data import (
    get_attachment_file_name,
    get_audit_attachment_path,
    get_audit_attachments,
)
from app.services.tasy_attachment_client import (
    MAX_RESPONSE_BYTES,
    add_tasy_attachment,
    delete_tasy_attachment,
    download_tasy_attachment,
    get_tasy_attachment,
)
from app.services.user_connection import get_user_connection
from app.services.audit_event_logging import record_audit_event

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)

MAX_ATTACHMENT_UPLOAD_BYTES = MAX_RESPONSE_BYTES


@router.get("/{audit_number}/attachments")
def list_attachments(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Lista os anexos associados à análise selecionada."""
    db_connection = get_user_connection(connection, session)
    try:
        return get_audit_attachments(db_connection, audit_number)
    finally:
        db_connection.close()


@router.post("/{audit_number}/attachments", status_code=201)
def add_attachment(
    audit_number: int,
    file: UploadFile = File(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Envia um arquivo ao storage do Tasy e cria seu registro na análise."""
    db_connection = get_user_connection(connection, session)
    try:
        ensure_audit_route_editable(db_connection, audit_number, session)
    finally:
        db_connection.close()

    file_name = (file.filename or "").replace("\\", "/").rsplit("/", 1)[-1]
    file_name = "".join(
        character
        for character in file_name
        if character >= " " and character != "\x7f"
    ).strip()[:255]
    if not file_name:
        raise HTTPException(status_code=422, detail="Selecione um arquivo válido.")

    content = file.file.read(MAX_ATTACHMENT_UPLOAD_BYTES + 1)
    if not content:
        raise HTTPException(status_code=422, detail="O arquivo selecionado está vazio.")
    if len(content) > MAX_ATTACHMENT_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail="O arquivo excede o limite de 25 MB.",
        )

    sequence = add_tasy_attachment(
        connection,
        session,
        audit_number,
        file_name,
        file.content_type or "application/octet-stream",
        content,
    )

    verification_connection = get_user_connection(connection, session)
    try:
        attachment = next(
            (
                item
                for item in get_audit_attachments(
                    verification_connection, audit_number
                )
                if item["sequence"] == sequence
            ),
            None,
        )
    finally:
        verification_connection.close()
    if attachment is None:
        raise HTTPException(
            status_code=502,
            detail="O Tasy não confirmou a gravação do anexo na análise.",
        )
    file_extension = file_name.rsplit(".", 1)[-1].lower() if "." in file_name else ""
    record_audit_event(
        connection,
        session,
        category="CHANGE",
        action="attachment_added",
        outcome="SUCCEEDED",
        source="BACKEND",
        resource_type="ATTACHMENT",
        resource_id=sequence,
        http_method="POST",
        endpoint="/audits/{audit_number}/attachments",
        http_status=201,
        details={"file_extension": file_extension} if file_extension else None,
    )
    return attachment


@router.get("/{audit_number}/attachments/{attachment_sequence}/content")
def get_attachment_content(
    audit_number: int,
    attachment_sequence: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Obtém o anexo somente se a sequência pertencer à análise solicitada."""
    db_connection = get_user_connection(connection, session)
    try:
        storage_path = get_audit_attachment_path(
            db_connection, audit_number, attachment_sequence
        )
    finally:
        db_connection.close()
    if not storage_path:
        raise HTTPException(
            status_code=404, detail="Anexo não encontrado nesta análise."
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
        action="attachment_previewed",
        outcome="SUCCEEDED",
        source="BACKEND",
        resource_type="ATTACHMENT",
        resource_id=attachment_sequence,
        http_method="GET",
        endpoint="/audits/{audit_number}/attachments/{attachment_sequence}/content",
        http_status=200,
        details={"file_extension": file_extension} if file_extension else None,
    )
    file_name = quote(original_file_name, safe="")
    return Response(
        content=content,
        media_type=media_type,
        headers={
            "Content-Disposition": f"inline; filename*=UTF-8''{file_name}",
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store",
        },
    )


@router.get("/{audit_number}/attachments/{attachment_sequence}/download")
def download_attachment(
    audit_number: int,
    attachment_sequence: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Baixa o arquivo original somente se pertencer à análise solicitada."""
    db_connection = get_user_connection(connection, session)
    try:
        storage_path = get_audit_attachment_path(
            db_connection, audit_number, attachment_sequence
        )
    finally:
        db_connection.close()
    if not storage_path:
        raise HTTPException(status_code=404, detail="Anexo não encontrado nesta análise.")

    content, file_name = download_tasy_attachment(connection, session, storage_path)
    file_extension = file_name.rsplit(".", 1)[-1].lower() if "." in file_name else ""
    record_audit_event(
        connection,
        session,
        category="ACCESS",
        action="attachment_download_requested",
        outcome="SUCCEEDED",
        source="BACKEND",
        resource_type="ATTACHMENT",
        resource_id=attachment_sequence,
        http_method="GET",
        endpoint="/audits/{audit_number}/attachments/{attachment_sequence}/download",
        http_status=200,
        details={"file_extension": file_extension} if file_extension else None,
    )
    quoted_file_name = quote(file_name, safe="")
    ascii_file_name = "".join(
        character
        if character.isascii() and (character.isalnum() or character in "._-")
        else "_"
        for character in file_name
    ).strip("._") or "anexo"
    return Response(
        content=content,
        media_type="application/octet-stream",
        headers={
            "Content-Disposition": (
                f'attachment; filename="{ascii_file_name}"; '
                f"filename*=UTF-8''{quoted_file_name}"
            ),
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store",
        },
    )


@router.delete("/{audit_number}/attachments/{attachment_sequence}")
def delete_attachment(
    audit_number: int,
    attachment_sequence: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Exclui o vínculo e o arquivo pelo serviço nativo do Tasy."""
    db_connection = get_user_connection(connection, session)
    try:
        ensure_audit_route_editable(db_connection, audit_number, session)
        attachment_exists = any(
            attachment["sequence"] == attachment_sequence
            for attachment in get_audit_attachments(db_connection, audit_number)
        )
        storage_path = get_audit_attachment_path(
            db_connection, audit_number, attachment_sequence
        )
    finally:
        db_connection.close()
    if not attachment_exists:
        raise HTTPException(
            status_code=404, detail="Anexo não encontrado nesta análise."
        )

    delete_tasy_attachment(
        connection,
        session,
        audit_number,
        attachment_sequence,
        storage_path,
    )

    verification_connection = get_user_connection(connection, session)
    try:
        attachment_remains = any(
            attachment["sequence"] == attachment_sequence
            for attachment in get_audit_attachments(
                verification_connection, audit_number
            )
        )
    finally:
        verification_connection.close()
    if attachment_remains:
        raise HTTPException(
            status_code=502,
            detail="O Tasy não confirmou a exclusão do registro do anexo.",
        )
    record_audit_event(
        connection,
        session,
        category="CHANGE",
        action="attachment_deleted",
        outcome="SUCCEEDED",
        source="BACKEND",
        resource_type="ATTACHMENT",
        resource_id=attachment_sequence,
        http_method="DELETE",
        endpoint="/audits/{audit_number}/attachments/{attachment_sequence}",
        http_status=200,
    )
    return {"deleted": True}
