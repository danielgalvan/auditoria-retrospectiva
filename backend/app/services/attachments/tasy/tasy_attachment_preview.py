"""Conversão de arquivos Tasy para prévia no navegador."""

from __future__ import annotations

import json
from pathlib import PurePosixPath
from typing import Any, Callable
from urllib.error import HTTPError, URLError
from urllib.request import Request as UrlRequest

from fastapi import HTTPException

from app.services.attachments.tasy.tasy_attachment_config import (
    IMAGE_CONVERT_PATH_SUFFIX,
    IMAGE_EXTENSIONS,
    MAX_RESPONSE_BYTES,
    PDF_CONVERT_PATH_SUFFIX,
    PDF_EXTENSION,
    TASY_APP_URLS,
)


def get_tasy_attachment(
    connection: str,
    session: dict[str, Any],
    storage_path: str,
    *,
    open_url: Callable[..., Any],
    refresh_session: Callable[[str, dict[str, Any]], None],
    validate_storage_path: Callable[[str], None],
    get_attachment_file_name: Callable[[str], str],
    find_file_data: Callable[[Any], tuple[bytes, str] | None],
) -> tuple[bytes, str]:
    """Converte o arquivo do storage para conteúdo de prévia, se suportado."""
    validate_storage_path(storage_path)
    refresh_session(connection, session)
    base_url = TASY_APP_URLS.get(connection)
    token = session.get("token_data", {}).get("access_token")
    if not base_url or not token:
        raise HTTPException(
            status_code=401,
            detail="Faça login novamente para acessar o anexo.",
        )

    origin = base_url.removesuffix("/TasyAppServer")
    file_name = get_attachment_file_name(storage_path)
    extension = PurePosixPath(file_name).suffix.lower()
    if extension == PDF_EXTENSION:
        convert_path_suffix = PDF_CONVERT_PATH_SUFFIX
    elif extension in IMAGE_EXTENSIONS:
        convert_path_suffix = IMAGE_CONVERT_PATH_SUFFIX
    else:
        raise HTTPException(
            status_code=415,
            detail=(
                "A prévia está disponível para imagens e PDF. "
                "Use o botão Baixar para obter os demais formatos."
            ),
        )

    headers = {
        "Accept": "application/json, text/plain, */*",
        "Authorization": f"BEARER {token}",
        "Content-Type": "application/json;charset=UTF-8",
        "active-feature-code": "1284",
        "feature-code": "1365",
        "feature-route": "corplsam",
        "locale-customization": "all",
        "tasybackendversion": "dev",
        "Origin": origin,
        "Referer": f"{origin}/",
        "User-Agent": "Auditorias Tecnicas/1.0",
    }
    cookie_header = session.get("tasy_cookie_header")
    if cookie_header:
        headers["Cookie"] = cookie_header
    request = UrlRequest(
        f"{base_url}{convert_path_suffix}",
        data=json.dumps([{"tipo": "String", "valor": storage_path}]).encode("utf-8"),
        headers=headers,
        method="POST",
    )
    try:
        with open_url(request, timeout=30) as response:
            content_length = response.headers.get("Content-Length")
            try:
                declared_length = int(content_length) if content_length else 0
            except ValueError:
                declared_length = 0
            if declared_length > MAX_RESPONSE_BYTES:
                raise HTTPException(
                    status_code=413,
                    detail="O anexo excede o tamanho permitido.",
                )
            body = response.read(MAX_RESPONSE_BYTES + 1)
            if len(body) > MAX_RESPONSE_BYTES:
                raise HTTPException(
                    status_code=413,
                    detail="O anexo excede o tamanho permitido.",
                )
    except HTTPError as error:
        if error.code == 401:
            raise HTTPException(
                status_code=401,
                detail="A sessão do Tasy expirou. Faça login novamente para visualizar o anexo.",
            ) from error
        if error.code == 403:
            raise HTTPException(
                status_code=403,
                detail="O Tasy não autorizou o acesso a este anexo.",
            ) from error
        if error.code == 404:
            raise HTTPException(
                status_code=404,
                detail="Arquivo não encontrado no Tasy.",
            ) from error
        raise HTTPException(
            status_code=502,
            detail="Não foi possível obter o anexo no Tasy.",
        ) from error
    except (URLError, TimeoutError) as error:
        raise HTTPException(
            status_code=502,
            detail="Não foi possível conectar ao Tasy.",
        ) from error

    try:
        payload = json.loads(body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        payload = body.decode("utf-8", errors="replace")
    result = find_file_data(payload)
    if not result:
        raise HTTPException(
            status_code=502,
            detail="O Tasy não retornou o conteúdo do anexo.",
        )
    return result
