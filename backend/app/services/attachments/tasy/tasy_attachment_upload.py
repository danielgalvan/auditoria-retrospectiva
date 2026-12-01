"""Envio dos arquivos para o storage do Tasy."""

from __future__ import annotations

import logging
import secrets
from pathlib import PurePosixPath
from typing import Any, Callable
from urllib.error import HTTPError, URLError
from urllib.request import Request as UrlRequest

from fastapi import HTTPException

from app.services.attachments.tasy.tasy_attachment_config import (
    OCCURRENCE_ATTACHMENT_FUNCTION_CODE,
    OCCURRENCE_ATTACHMENT_STORAGE_FILE_NAME_LIMIT,
)


def upload_tasy_attachment(
    base_url: str,
    headers: dict[str, str],
    file_name: str,
    content_type: str,
    content: bytes,
    *,
    open_url: Callable[..., Any],
    decode_response: Callable[[bytes, str], Any],
    validate_storage_path: Callable[[str], None],
) -> str:
    boundary = f"----CodexAttachment{secrets.token_hex(18)}"
    safe_header_file_name = file_name.replace("\\", "\\\\").replace('"', '\\"')
    body = (
        (
            f"--{boundary}\r\n"
            'Content-Disposition: form-data; name="file"; '
            f'filename="{safe_header_file_name}"\r\n'
            f"Content-Type: {content_type}\r\n\r\n"
        ).encode("utf-8")
        + content
        + f"\r\n--{boundary}--\r\n".encode("ascii")
    )
    upload_headers = {
        key: value for key, value in headers.items() if key.lower() != "content-type"
    }
    upload_headers.update(
        {
            "Accept": "*/*",
            "Content-Type": f"multipart/form-data; boundary={boundary}",
            "Content-Length": str(len(body)),
        }
    )
    request = UrlRequest(
        f"{base_url}/resources/files",
        data=body,
        headers=upload_headers,
        method="POST",
    )
    try:
        with open_url(request, timeout=60) as response:
            response_body = response.read(1024 * 1024)
    except HTTPError as error:
        if error.code == 401:
            raise HTTPException(
                status_code=401,
                detail="A sessão do Tasy expirou. Faça login novamente para adicionar o anexo.",
            ) from error
        if error.code == 403:
            raise HTTPException(
                status_code=403,
                detail="O Tasy não autorizou o envio deste anexo.",
            ) from error
        raise HTTPException(
            status_code=502,
            detail="Não foi possível enviar o arquivo ao storage do Tasy.",
        ) from error
    except (URLError, TimeoutError) as error:
        raise HTTPException(
            status_code=502,
            detail="Não foi possível conectar ao storage do Tasy.",
        ) from error

    uploaded = decode_response(
        response_body, "O Tasy retornou uma localização de arquivo inválida."
    )
    if isinstance(uploaded, list):
        storage_path = uploaded[0] if uploaded else None
    elif isinstance(uploaded, str):
        storage_path = uploaded
    elif isinstance(uploaded, dict):
        storage_path = uploaded.get("file") or uploaded.get("stored")
    else:
        storage_path = None
    if not isinstance(storage_path, str):
        raise HTTPException(
            status_code=502,
            detail="O Tasy não retornou a localização do arquivo enviado.",
        )
    validate_storage_path(storage_path)
    return storage_path


def limit_occurrence_storage_file_name(
    file_name: str,
    *,
    token_factory: Callable[[int], str] = secrets.token_hex,
) -> str:
    """Limita e torna único o nome enviado no locator do campo DS_ANEXO."""
    file_name = PurePosixPath(file_name.replace("\\", "/")).name or "anexo"
    suffix = PurePosixPath(file_name).suffix
    if len(suffix) > 12:
        suffix = f".{suffix[-11:].lstrip('.')}"
    token = token_factory(4)
    stem_limit = (
        OCCURRENCE_ATTACHMENT_STORAGE_FILE_NAME_LIMIT - len(suffix) - len(token) - 1
    )
    stem = PurePosixPath(file_name).stem[:stem_limit] or "anexo"[:stem_limit]
    return f"{stem}-{token}{suffix}"


def upload_occurrence_attachment(
    connection: str,
    session: dict[str, Any],
    file_name: str,
    content_type: str,
    content: bytes,
    *,
    get_schematic_headers: Callable[..., tuple[str, dict[str, str]]],
    upload_file: Callable[..., str],
    limit_file_name: Callable[[str], str],
    logger: logging.Logger,
) -> str:
    """Envia o arquivo ao storage usando o contexto de Cadastros do Tasy."""
    base_url, headers = get_schematic_headers(connection, session)
    headers["feature-code"] = str(OCCURRENCE_ATTACHMENT_FUNCTION_CODE)
    storage_file_name = limit_file_name(file_name)
    storage_path = upload_file(
        base_url, headers, storage_file_name, content_type, content
    )
    if len(storage_path) > 255:
        logger.warning(
            "Locator de anexo do Tasy excede o limite: locator_chars=%s storage_name_chars=%s",
            len(storage_path),
            len(storage_file_name),
        )
    return storage_path
