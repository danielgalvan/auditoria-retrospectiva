"""Rotas de consulta e visualização de anexos da análise."""

from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, Query, Response

from app.security.session import require_authenticated_connection
from app.services.audit_attachments_data import (
    get_attachment_file_name,
    get_audit_attachment_path,
    get_audit_attachments,
)
from app.services.tasy_attachment_client import (
    download_tasy_attachment,
    get_tasy_attachment,
)
from app.services.user_connection import get_user_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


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
        raise HTTPException(status_code=404, detail="Anexo não encontrado nesta análise.")

    content, media_type = get_tasy_attachment(connection, session, storage_path)
    file_name = quote(get_attachment_file_name(storage_path), safe="")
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
