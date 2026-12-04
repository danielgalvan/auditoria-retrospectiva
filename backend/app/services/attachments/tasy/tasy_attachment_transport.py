"""Transporte HTTP autenticado e tratamento de respostas do Tasy."""

import json
import re
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request as UrlRequest, urlopen

from fastapi import HTTPException

from app.services.attachments.tasy.tasy_attachment_config import MAX_RESPONSE_BYTES, TASY_APP_URLS
from app.services.auth.tasy.tasy_token_refresh import refresh_tasy_session


def _get_schematic_headers(
    connection: str,
    session: dict[str, Any],
    *,
    refresh_session=None,
    missing_session_detail: str = "Faça login novamente para acessar os anexos.",
) -> tuple[str, dict[str, str]]:
    base_url = TASY_APP_URLS.get(connection)
    if base_url or refresh_session is not None:
        (refresh_session or refresh_tasy_session)(connection, session)
    token = session.get("token_data", {}).get("access_token")
    if not base_url or not token:
        raise HTTPException(
            status_code=401,
            detail=missing_session_detail,
        )

    origin = base_url.removesuffix("/TasyAppServer")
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
    return base_url, headers


def _get_tasy_error_detail(error: HTTPError) -> str:
    raw_body = error.read(4096)
    if not raw_body:
        return ""
    text = raw_body.decode("utf-8", errors="replace").strip()
    try:
        payload = json.loads(text)
    except json.JSONDecodeError:
        payload = None

    detail = ""
    preferred_keys = ("detail", "message", "error", "mensagem", "descricao")

    def find_message(value: Any) -> str:
        if isinstance(value, dict):
            for key in preferred_keys:
                message = value.get(key)
                if isinstance(message, str) and message.strip():
                    return message.strip()
            for nested in value.values():
                message = find_message(nested)
                if message:
                    return message
        elif isinstance(value, list):
            for nested in value:
                message = find_message(nested)
                if message:
                    return message
        return ""

    if payload is not None:
        detail = find_message(payload)
    detail = detail or text
    detail = re.sub(
        r"(?i)bearer[\s+]+[A-Za-z0-9._~-]{24,}", "Bearer [oculto]", detail
    )
    detail = re.sub(
        r"\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b",
        "[token oculto]",
        detail,
    )
    return detail[:500]


def _post_tasy_json(
    url: str,
    headers: dict[str, str],
    payload: dict[str, Any],
    action: str = "excluir o anexo",
) -> bytes:
    request = UrlRequest(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers=headers,
        method="POST",
    )
    try:
        with urlopen(request, timeout=30) as response:
            return response.read(MAX_RESPONSE_BYTES + 1)
    except HTTPError as error:
        if error.code == 401:
            raise HTTPException(
                status_code=401,
                detail=f"A sessão do Tasy expirou. Faça login novamente para {action}.",
            ) from error
        if error.code == 403:
            raise HTTPException(
                status_code=403,
                detail=f"O Tasy não autorizou {action}.",
            ) from error
        if error.code == 404:
            raise HTTPException(
                status_code=404,
                detail="Anexo não encontrado no Tasy.",
            ) from error
        tasy_detail = _get_tasy_error_detail(error)
        detail = f"Não foi possível {action} no Tasy (HTTP {error.code})."
        if tasy_detail:
            detail = f"{detail} Detalhe informado pelo Tasy: {tasy_detail}"
        raise HTTPException(
            status_code=502,
            detail=detail,
        ) from error
    except (URLError, TimeoutError) as error:
        raise HTTPException(
            status_code=502,
            detail=f"Não foi possível conectar ao Tasy para {action}.",
        ) from error


def _decode_tasy_json(body: bytes, detail: str) -> Any:
    if len(body) > MAX_RESPONSE_BYTES:
        raise HTTPException(status_code=502, detail=detail)
    try:
        return json.loads(body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise HTTPException(status_code=502, detail=detail) from error
