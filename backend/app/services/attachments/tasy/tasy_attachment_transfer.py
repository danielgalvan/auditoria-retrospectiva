"""Exclusão e download dos arquivos originais armazenados no Tasy."""

from __future__ import annotations

from typing import Any, Callable
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request as UrlRequest

from fastapi import HTTPException

from app.services.attachments.tasy.tasy_attachment_config import (
    OCCURRENCE_ATTACHMENT_FUNCTION_CODE,
    TASY_APP_URLS,
)


def delete_tasy_attachment_file(
    connection: str,
    session: dict[str, Any],
    storage_path: str,
    *,
    open_url: Callable[..., Any],
    refresh_session: Callable[[str, dict[str, Any]], None],
    validate_storage_path: Callable[[str], None],
) -> bool:
    """Remove o arquivo do storage após excluir seu vínculo no Oracle."""
    validate_storage_path(storage_path)
    refresh_session(connection, session)
    base_url = TASY_APP_URLS.get(connection)
    token = session.get("token_data", {}).get("access_token")
    if not base_url or not token:
        raise HTTPException(
            status_code=401,
            detail="Faça login novamente para excluir o arquivo do anexo.",
        )

    origin = base_url.removesuffix("/TasyAppServer")
    headers = {
        "Accept": "application/json, text/plain, */*",
        "Authorization": f"BEARER {token}",
        "active-feature-code": "1284",
        "feature-code": str(OCCURRENCE_ATTACHMENT_FUNCTION_CODE),
        "Origin": origin,
        "Referer": f"{origin}/",
        "User-Agent": "Auditorias Tecnicas/1.0",
    }
    cookie_header = session.get("tasy_cookie_header")
    if cookie_header:
        headers["Cookie"] = cookie_header
    encoded_storage_path = quote(storage_path, safe="")
    request = UrlRequest(
        f"{base_url}/resources/files?file={encoded_storage_path}",
        headers=headers,
        method="DELETE",
    )
    try:
        with open_url(request, timeout=30) as response:
            response.read(4096)
            return True
    except HTTPError as error:
        if error.code == 404:
            return False
        if error.code == 401:
            raise HTTPException(
                status_code=401,
                detail="A sessão do Tasy expirou ao excluir o arquivo do anexo.",
            ) from error
        if error.code == 403:
            raise HTTPException(
                status_code=403,
                detail="O Tasy não autorizou a exclusão do arquivo do anexo.",
            ) from error
        raise HTTPException(
            status_code=502,
            detail="Não foi possível excluir o arquivo do storage do Tasy.",
        ) from error
    except (URLError, TimeoutError) as error:
        raise HTTPException(
            status_code=502,
            detail="Não foi possível conectar ao storage do Tasy para excluir o arquivo.",
        ) from error


def download_tasy_attachment(
    connection: str,
    session: dict[str, Any],
    storage_path: str,
    *,
    open_url: Callable[..., Any],
    refresh_session: Callable[[str, dict[str, Any]], None],
    validate_storage_path: Callable[[str], None],
    get_attachment_file_name: Callable[[str], str],
    read_download_body: Callable[[Any], bytes],
    get_download_file_name: Callable[[str, str], str],
) -> tuple[bytes, str]:
    """Baixa o arquivo original do Tasy usando as credenciais da sessão do backend."""
    validate_storage_path(storage_path)
    refresh_session(connection, session)
    base_url = TASY_APP_URLS.get(connection)
    token = session.get("token_data", {}).get("access_token")
    if not base_url or not token:
        raise HTTPException(
            status_code=401,
            detail="Faça login novamente para baixar o anexo.",
        )

    origin = base_url.removesuffix("/TasyAppServer")
    fallback_file_name = get_attachment_file_name(storage_path)
    encoded_storage_path = quote(storage_path, safe="")
    headers = {
        "Accept": "*/*",
        "Accept-Encoding": "identity",
        "Authorization": f"BEARER {token}",
        "Origin": origin,
        "Referer": f"{origin}/",
        "User-Agent": "Auditorias Tecnicas/1.0",
    }
    cookie_header = session.get("tasy_cookie_header")
    if cookie_header:
        headers["Cookie"] = cookie_header
    request = UrlRequest(
        f"{base_url}/resources/files?file={encoded_storage_path}",
        headers=headers,
        method="GET",
    )

    try:
        with open_url(request, timeout=30) as response:
            content = read_download_body(response)
            response_type = (
                response.headers.get("Content-Type", "")
                .split(";", 1)[0]
                .strip()
                .lower()
            )
            if not content or response_type in {
                "application/json",
                "text/html",
                "application/xhtml+xml",
            }:
                raise HTTPException(
                    status_code=502,
                    detail="O Tasy não retornou o conteúdo esperado para download.",
                )
            file_name = get_download_file_name(
                response.headers.get("Content-Disposition", ""),
                fallback_file_name,
            )
            return content, file_name
    except HTTPError as error:
        if error.code == 401:
            raise HTTPException(
                status_code=401,
                detail="A sessão do Tasy expirou. Faça login novamente para baixar o anexo.",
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
            detail="Não foi possível baixar o anexo do Tasy.",
        ) from error
    except (URLError, TimeoutError) as error:
        raise HTTPException(
            status_code=502,
            detail="Não foi possível conectar ao Tasy.",
        ) from error
