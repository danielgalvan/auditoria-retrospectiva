"""Autenticação da aplicação usando o OAuth do Tasy."""

import json
import secrets
import time
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request as UrlRequest, urlopen

from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, Field

from app.database.connection import get_connection


SESSION_COOKIE = "audit_session"
OAUTH_URLS = {
    "OPS": "https://tasyops.unimedcuritiba.com.br/TasyAppServer/resources/public/security/oauth",
    "OPS_Projetos": "https://tasyopsprojetos.unimedcuritiba.com.br/TasyAppServer/resources/public/security/oauth",
}

router = APIRouter(prefix="/auth", tags=["Autenticação"])
_sessions: dict[str, dict[str, Any]] = {}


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


def get_display_name(connection_name: str, username: str) -> str:
    """Obtém o nome descritivo sem impedir o login se o cadastro não estiver disponível."""
    connection = None
    cursor = None
    try:
        connection = get_connection(connection_name)
        cursor = connection.cursor()
        cursor.execute(
            "SELECT NVL(ds_usuario, nm_usuario) FROM usuario WHERE nm_usuario = :username",
            {"username": username},
        )
        row = cursor.fetchone()
        return row[0] if row and row[0] else username
    except Exception:
        return username
    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()


@router.post("/login")
def login(payload: LoginPayload, response: Response):
    token_data = request_oauth_token(payload)
    if not token_data.get("access_token"):
        raise HTTPException(status_code=502, detail="O serviço de autenticação não retornou um token válido.")

    session_id = secrets.token_urlsafe(32)
    expires_in = int(token_data.get("expires_in", 3600))
    display_name = get_display_name(payload.connection, payload.username)
    _sessions[session_id] = {
        "username": payload.username,
        "display_name": display_name,
        "connection": payload.connection,
        "token_data": token_data,
        "expires_at": time.time() + expires_in,
    }
    response.set_cookie(
        key=SESSION_COOKIE,
        value=session_id,
        httponly=True,
        samesite="lax",
        secure=False,
        max_age=expires_in,
    )
    return {
        "username": payload.username,
        "display_name": display_name,
        "connection": payload.connection,
        "expires_in": expires_in,
    }


def get_current_session(audit_session: str | None = Cookie(default=None)) -> dict[str, Any]:
    session = _sessions.get(audit_session or "")
    if not session or session["expires_at"] <= time.time():
        if audit_session:
            _sessions.pop(audit_session, None)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Sessão inválida ou expirada.")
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
    }


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response, audit_session: str | None = Cookie(default=None)):
    if audit_session:
        _sessions.pop(audit_session, None)
    response.delete_cookie(SESSION_COOKIE, samesite="lax")
