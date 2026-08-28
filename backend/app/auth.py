"""Autenticação da aplicação usando o OAuth do Tasy."""

import json
import os
import secrets
import time
import base64
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request as UrlRequest, urlopen

from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, Field

from app.database.connection import get_connection
from app.services.user_establishment_data import (
    DEFAULT_PROFILE_NAME,
    get_establishment_name,
    get_user_establishment,
    get_user_profile_name,
)

SESSION_COOKIE = "audit_session"
DEFAULT_SESSION_IDLE_TIMEOUT_SECONDS = 12 * 60 * 60
OAUTH_URLS = {
    "OPS": "https://tasyops.unimedcuritiba.com.br/TasyAppServer/resources/public/security/oauth",
    "OPS_Projetos": "https://tasyopsprojetos.unimedcuritiba.com.br/TasyAppServer/resources/public/security/oauth",
}
SYSTEM_INFO_URLS = {
    "OPS": "https://tasyops.unimedcuritiba.com.br/TasyAppServer/resources/public/system/info",
    "OPS_Projetos": "https://tasyopsprojetos.unimedcuritiba.com.br/TasyAppServer/resources/public/system/info",
}

router = APIRouter(prefix="/auth", tags=["Autenticação"])
_sessions: dict[str, dict[str, Any]] = {}


def get_session_idle_timeout_seconds() -> int:
    """Tempo máximo sem atividade antes de encerrar uma sessão local."""
    raw_value = os.getenv("SESSION_IDLE_TIMEOUT_SECONDS", str(DEFAULT_SESSION_IDLE_TIMEOUT_SECONDS))
    try:
        return max(60, int(raw_value))
    except ValueError:
        return DEFAULT_SESSION_IDLE_TIMEOUT_SECONDS


def set_session_cookie(response: Response, session_id: str, max_age: int) -> None:
    response.set_cookie(
        key=SESSION_COOKIE,
        value=session_id,
        httponly=True,
        samesite="lax",
        secure=os.getenv("APP_ENV", "development").lower() == "production",
        max_age=max_age,
    )


class LoginPayload(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=256)
    connection: str
    computerName: str | None = None
    osUsername: str | None = None
    scope: str = "WTASY"
    timezone: str = "America/Sao_Paulo"
    ipMachine: str | None = None


def request_oauth_token(payload: LoginPayload) -> dict[str, Any]:
    url = OAUTH_URLS.get(payload.connection)
    if not url:
        raise HTTPException(status_code=400, detail="Conexão selecionada inválida.")

    body = json.dumps(
        {
            "username": payload.username,
            "password": payload.password,
            "computerName": payload.computerName,
            "osUsername": payload.osUsername,
            "scope": payload.scope,
            "timezone": payload.timezone,
            "ipMachine": payload.ipMachine,
        }
    ).encode("utf-8")
    request = UrlRequest(url, data=body, headers={"Content-Type": "application/json"}, method="POST")

    try:
        with urlopen(request, timeout=20) as response:
            return json.loads(response.read().decode("utf-8"))
    except HTTPError as error:
        if error.code in {400, 401, 403}:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Usuário ou senha inválidos para a conexão selecionada.",
            ) from error
        raise HTTPException(status_code=502, detail="Não foi possível autenticar no Tasy.") from error
    except (URLError, TimeoutError) as error:
        raise HTTPException(status_code=502, detail="Não foi possível conectar ao serviço de autenticação.") from error


def get_tasy_version(connection_name: str) -> str:
    """Obtém a versão pelo endpoint público de informações do sistema."""
    url = SYSTEM_INFO_URLS.get(connection_name)
    if not url:
        return "Versão indisponível"

    try:
        with urlopen(UrlRequest(url, method="GET"), timeout=10) as response:
            info = json.loads(response.read().decode("utf-8"))
            return str(info[0]) if isinstance(info, list) and info else "Versão indisponível"
    except (HTTPError, URLError, TimeoutError, json.JSONDecodeError):
        return "Versão indisponível"


def get_session_metadata(connection_name: str, username: str, token_data: dict[str, Any]) -> dict[str, str]:
    claims = get_token_claims(token_data.get("access_token", ""))
    return {
        "display_name": str(claims.get("name") or username),
        "database": str(claims.get("datasource") or connection_name),
        "tasy_version": "Versão indisponível",
    }


def get_user_establishment_from_database(connection_name: str, username: str) -> tuple[int, str]:
    """Busca o estabelecimento e seu nome para armazená-los na sessão."""
    db_connection = get_connection(connection_name)
    try:
        establishment = get_user_establishment(db_connection, username)
        return establishment, get_establishment_name(db_connection, establishment)
    finally:
        db_connection.close()


def get_user_profile_from_database(connection_name: str, username: str) -> str:
    """Busca o nome do perfil inicial do usuário."""
    db_connection = get_connection(connection_name)
    try:
        return get_user_profile_name(db_connection, username)
    finally:
        db_connection.close()


def get_token_claims(access_token: str) -> dict[str, Any]:
    """Extrai somente dados de exibição do payload JWT emitido pelo OAuth."""
    try:
        encoded_payload = access_token.split(".")[1]
        padding = "=" * (-len(encoded_payload) % 4)
        return json.loads(base64.urlsafe_b64decode(encoded_payload + padding))
    except (IndexError, ValueError, UnicodeDecodeError, json.JSONDecodeError):
        return {}


@router.post("/login")
def login(payload: LoginPayload, response: Response):
    token_data = request_oauth_token(payload)
    if not token_data.get("access_token"):
        raise HTTPException(status_code=502, detail="O serviço de autenticação não retornou um token válido.")

    session_id = secrets.token_urlsafe(32)
    # O token do Tasy é usado apenas para validar as credenciais no login. A
    # sessão da aplicação tem prazo próprio e renovado a cada requisição.
    expires_in = get_session_idle_timeout_seconds()
    metadata = get_session_metadata(payload.connection, payload.username, token_data)
    metadata["tasy_version"] = get_tasy_version(payload.connection)
    establishment, establishment_name = get_user_establishment_from_database(
        payload.connection,
        payload.username,
    )
    profile_name = get_user_profile_from_database(payload.connection, payload.username)
    _sessions[session_id] = {
        "username": payload.username,
        "display_name": metadata["display_name"],
        "connection": payload.connection,
        "database": metadata["database"],
        "tasy_version": metadata["tasy_version"],
        "establishment": establishment,
        "establishment_name": establishment_name,
        "profile_name": profile_name,
        "token_data": token_data,
        "expires_at": time.time() + expires_in,
    }
    set_session_cookie(response, session_id, expires_in)
    return {
        "username": payload.username,
        "display_name": metadata["display_name"],
        "connection": payload.connection,
        "database": metadata["database"],
        "tasy_version": metadata["tasy_version"],
        "establishment": establishment,
        "establishment_name": establishment_name,
        "profile_name": profile_name,
        "expires_in": expires_in,
    }


def get_current_session(
    response: Response,
    audit_session: str | None = Cookie(default=None),
) -> dict[str, Any]:
    session = _sessions.get(audit_session or "")
    if not session or session["expires_at"] <= time.time():
        if audit_session:
            _sessions.pop(audit_session, None)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Sessão inválida ou expirada.")

    idle_timeout = get_session_idle_timeout_seconds()
    session["expires_at"] = time.time() + idle_timeout
    set_session_cookie(response, audit_session, idle_timeout)
    return session


def require_authenticated_connection(request: Request, session: dict[str, Any] = Depends(get_current_session)):
    connection = request.query_params.get("connection")
    if connection != session["connection"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="A conexão não corresponde à sessão autenticada.")
    return session


@router.get("/session")
def session(session: dict[str, Any] = Depends(get_current_session)):
    return {
        "username": session["username"],
        "display_name": session.get("display_name", session["username"]),
        "connection": session["connection"],
        "database": session.get("database", session["connection"]),
        "tasy_version": session.get("tasy_version", "Versão indisponível"),
        "establishment": session.get("establishment", 1),
        "establishment_name": session.get("establishment_name", "Estabelecimento não informado"),
        "profile_name": session.get("profile_name", DEFAULT_PROFILE_NAME),
    }


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response, audit_session: str | None = Cookie(default=None)):
    if audit_session:
        _sessions.pop(audit_session, None)
    response.delete_cookie(
        SESSION_COOKIE,
        samesite="lax",
        secure=os.getenv("APP_ENV", "development").lower() == "production",
    )
