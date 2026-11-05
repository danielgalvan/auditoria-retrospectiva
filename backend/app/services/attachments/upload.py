"""Validação compartilhada para arquivos enviados à API."""

from fastapi import HTTPException, UploadFile

from app.services.attachments.tasy.tasy_attachment_client import MAX_RESPONSE_BYTES

MAX_ATTACHMENT_UPLOAD_BYTES = MAX_RESPONSE_BYTES


def read_attachment_upload(
    file: UploadFile, max_bytes: int = MAX_ATTACHMENT_UPLOAD_BYTES
) -> tuple[str, bytes]:
    """Retorna nome seguro e conteúdo, rejeitando arquivo vazio ou acima de 25 MB."""
    file_name = (file.filename or "").replace("\\", "/").rsplit("/", 1)[-1]
    file_name = "".join(
        character for character in file_name if character >= " " and character != "\x7f"
    ).strip()[:255]
    if not file_name:
        raise HTTPException(status_code=422, detail="Selecione um arquivo válido.")

    content = file.file.read(max_bytes + 1)
    if not content:
        raise HTTPException(status_code=422, detail="O arquivo selecionado está vazio.")
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=413,
            detail="O arquivo excede o limite de 25 MB.",
        )
    return file_name, content
