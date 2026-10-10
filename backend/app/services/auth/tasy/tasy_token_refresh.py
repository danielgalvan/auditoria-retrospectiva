"""Renovação do token Tasy usando o refresh token emitido no login."""

import json
import threading
import time
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request as UrlRequest, urlopen

from fastapi import HTTPException

from app.services.attachments.tasy.tasy_attachment_config import TASY_APP_URLS
from app.services.auth.tasy.tasy_oauth_client import get_token_claims

_REFRESH_MARGIN_SECONDS = 60
_LOCK_CREATION_GUARD = threading.Lock()


def _session_lock(session: dict[str, Any]) -> threading.Lock:
    with _LOCK_CREATION_GUARD:
        lock = session.get("_tasy_refresh_lock")
        if lock is None:
            lock = threading.Lock()
            session["_tasy_refresh_lock"] = lock
        return lock


def _cookie_pairs(cookie_header: str) -> dict[str, str]:
    pairs = {}
    for part in cookie_header.split(";"):
        name, separator, value = part.strip().partition("=")
        if separator and name:
            pairs[name] = value
    return pairs


def _merge_response_cookies(cookie_header: str, set_cookie_headers: list[str]) -> str:
    cookies = _cookie_pairs(cookie_header)
    for header in set_cookie_headers:
        cookie, *attributes = header.split(";")
        name, separator, value = cookie.strip().partition("=")
        if not separator or not name:
            continue
        if any(attribute.strip().lower() == "max-age=0" for attribute in attributes):
            cookies.pop(name, None)
        else:
            cookies[name] = value
    return "; ".join(f"{name}={value}" for name, value in cookies.items())


def _token_expiration(access_token: str) -> int | None:
    value = get_token_claims(access_token).get("exp")
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def _refresh_payload(response_data: Any) -> dict[str, Any]:
    payload = response_data
    for _ in range(3):
        if isinstance(payload, list):
            payload = payload[0] if payload else {}
        if not isinstance(payload, dict) or payload.get("access_token"):
            break
        nested = payload.get("dados")
        if isinstance(nested, str):
            try:
                nested = json.loads(nested)
            except json.JSONDecodeError:
                break
        if not isinstance(nested, (dict, list)):
            break
        payload = nested
    return payload if isinstance(payload, dict) else {}


def _refresh_token_request(connection: str, session: dict[str, Any]) -> dict[str, Any]:
    base_url = TASY_APP_URLS.get(connection)
    token_data = session.get("token_data") or {}
    access_token = token_data.get("access_token")
    refresh_token = token_data.get("refresh_token")
    if not base_url or not access_token or not refresh_token:
        raise HTTPException(
            status_code=401,
            detail="Não há credencial de renovação disponível para a sessão do Tasy.",
        )

    origin = base_url.removesuffix("/TasyAppServer")
    cookie_header = session.get("tasy_cookie_header", "")
    cookies = _cookie_pairs(cookie_header)
    cookies["Authorization"] = f"BEARER+{access_token}"
    xsrf_token = (
        session.get("tasy_xsrf_token")
        or cookies.get("xsrf-token")
        or cookies.get("crsftoken")
    )
    if xsrf_token:
        cookies["crsftoken"] = xsrf_token
    headers = {
        "Accept": "application/json, text/plain, */*",
        "Content-Type": "application/json;charset=UTF-8",
        "active-feature-code": "1284",
        "feature-code": "1284",
        "feature-route": "corplsap",
        "locale-customization": "all",
        "tasybackendversion": "dev",
        "Origin": origin,
        "Referer": f"{origin}/",
        "User-Agent": "Auditorias Tecnicas/1.0",
        "Cookie": "; ".join(f"{name}={value}" for name, value in cookies.items()),
    }
    if xsrf_token:
        headers["xsrf-token"] = xsrf_token
        headers["crsftoken"] = xsrf_token

    request = UrlRequest(
        f"{base_url}/resources/public/security/oauth/refresh",
        data=json.dumps(
            {"refreshToken": refresh_token, "accessToken": access_token}
        ).encode("utf-8"),
        headers=headers,
        method="POST",
    )
    try:
        with urlopen(request, timeout=20) as response:
            response_data = json.loads(response.read().decode("utf-8"))
            refreshed = _refresh_payload(response_data)
            if not refreshed.get("access_token"):
                raise HTTPException(
                    status_code=502,
                    detail="O Tasy não retornou um novo token de acesso.",
                )
            if not refreshed.get("refresh_token"):
                refreshed["refresh_token"] = refresh_token

            response_headers = getattr(response, "headers", None)
            get_all_headers = getattr(response_headers, "get_all", None)
            set_cookie_headers = (
                get_all_headers("Set-Cookie", [])
                if get_all_headers is not None
                else []
            )
            session["token_data"] = {**token_data, **refreshed}
            session["tasy_cookie_header"] = _merge_response_cookies(
                cookie_header, [str(value) for value in set_cookie_headers]
            )
            refreshed_xsrf_token = (
                response_headers.get("xsrf-token") if response_headers else None
            )
            if refreshed_xsrf_token:
                session["tasy_xsrf_token"] = str(refreshed_xsrf_token)
                refreshed_cookies = _cookie_pairs(session["tasy_cookie_header"])
                refreshed_cookies["crsftoken"] = str(refreshed_xsrf_token)
                session["tasy_cookie_header"] = "; ".join(
                    f"{name}={value}" for name, value in refreshed_cookies.items()
                )
            return refreshed
    except HTTPError as error:
        if error.code in {400, 401, 403}:
            raise HTTPException(
                status_code=401,
                detail="Não foi possível renovar a sessão do Tasy. Entre novamente na aplicação.",
            ) from error
        raise HTTPException(
            status_code=502,
            detail="Não foi possível renovar a sessão do Tasy.",
        ) from error
    except (URLError, TimeoutError) as error:
        raise HTTPException(
            status_code=502,
            detail="Não foi possível conectar ao serviço de renovação do Tasy.",
        ) from error
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise HTTPException(
            status_code=502,
            detail="O Tasy retornou uma resposta inválida ao renovar o token.",
        ) from error


def refresh_tasy_session(
    connection: str,
    session: dict[str, Any],
    *,
    force: bool = False,
) -> bool:
    """Renova preventivamente o token e preserva a sessão/cookies Tasy atuais."""
    token_data = session.get("token_data") or {}
    access_token = token_data.get("access_token")
    if not access_token:
        raise HTTPException(status_code=401, detail="Sessão do Tasy indisponível.")

    expiration = _token_expiration(access_token)
    if not force and (expiration is None or expiration - time.time() > _REFRESH_MARGIN_SECONDS):
        return False

    with _session_lock(session):
        token_data = session.get("token_data") or {}
        access_token = token_data.get("access_token")
        expiration = _token_expiration(access_token or "")
        if not force and (expiration is None or expiration - time.time() > _REFRESH_MARGIN_SECONDS):
            return False
        _refresh_token_request(connection, session)
        return True
