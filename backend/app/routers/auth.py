"""Endpoints de login, consulta e encerramento de sessão."""

import os
from typing import Any

from fastapi import APIRouter, Cookie, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field

from app.security.session import (
    SESSION_COOKIE,
    clear_session,
    create_session,
    get_current_session,
    get_session_data,
    set_session_cookie,
)
from app.services.tasy_oauth_client import (
    get_configured_connections,
    get_session_metadata,
    get_tasy_version,
    request_oauth_token,
)
from app.services.user_establishment_data import DEFAULT_PROFILE_NAME
from app.services.user_session_data import (
    get_user_establishment_from_database,
    get_user_profile_for_login_from_database,
)
from app.services.audit_event_logging import record_audit_event

router = APIRouter(prefix="/auth", tags=["Autenticação"])


class LoginPayload(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=256)
    connection: str
    computerName: str | None = None
    osUsername: str | None = None
    scope: str = "WTASY"
    timezone: str = "America/Sao_Paulo"
    ipMachine: str | None = None


@router.get("/connections")
def connections():
    """Retorna nomes de conexões configuradas, sem expor parâmetros ou credenciais."""
    return get_configured_connections()


@router.post("/login")
def login(
    payload: LoginPayload,
    response: Response,
    audit_session: str | None = Cookie(default=None),
):
    previous_session = get_session_data(audit_session)
    try:
        token_data = request_oauth_token(payload)
        if not token_data.get("access_token"):
            raise HTTPException(
                status_code=502,
                detail="O serviço de autenticação não retornou um token válido.",
            )

        metadata = get_session_metadata(payload.connection, payload.username, token_data)
        metadata["tasy_version"] = get_tasy_version(payload.connection)
        establishment, establishment_name = get_user_establishment_from_database(
            payload.connection,
            payload.username,
        )
        profile_code, profile_name, profile_role = get_user_profile_for_login_from_database(
            payload.connection, payload.username
        )
        session_data = {
            "username": payload.username,
            "display_name": metadata["display_name"],
            "connection": payload.connection,
            "database": metadata["database"],
            "tasy_version": metadata["tasy_version"],
            "establishment": establishment,
            "establishment_name": establishment_name,
            "profile_name": profile_name,
            "profile_code": profile_code,
            "profile_role": profile_role,
            "token_data": dict(token_data),
            "tasy_cookie_header": getattr(token_data, "session_cookie_header", ""),
        }
        # Só substitui a sessão anterior quando o novo login terminou com sucesso.
        if isinstance(audit_session, str):
            clear_session(audit_session)
        session_id, expires_in = create_session(session_data)
        set_session_cookie(response, session_id, expires_in)
    except HTTPException as error:
        record_audit_event(
            payload.connection,
            None,
            category="ACCESS",
            action="login_failed",
            outcome="DENIED" if error.status_code in {401, 403} else "FAILED",
            source="BACKEND",
            http_method="POST",
            endpoint="/auth/login",
            http_status=error.status_code,
            error_code=f"HTTP_{error.status_code}",
            error_stage="authentication",
            error_summary="Tentativa de autenticação não concluída.",
        )
        raise
    except Exception:
        record_audit_event(
            payload.connection,
            None,
            category="ACCESS",
            action="login_failed",
            outcome="FAILED",
            source="BACKEND",
            http_method="POST",
            endpoint="/auth/login",
            http_status=500,
            error_code="AUTHENTICATION_ERROR",
            error_stage="authentication",
            error_summary="Tentativa de autenticação não concluída.",
        )
        raise

    record_audit_event(
        payload.connection,
        session_data,
        category="ACCESS",
        action="login_succeeded",
        outcome="SUCCEEDED",
        source="BACKEND",
        resource_type="SESSION",
        http_method="POST",
        endpoint="/auth/login",
        http_status=200,
    )
    if previous_session:
        record_audit_event(
            previous_session.get("connection", ""),
            previous_session,
            category="ACCESS",
            action="session_replaced",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="SESSION",
            http_method="POST",
            endpoint="/auth/login",
            http_status=200,
        )
    return {
        "username": payload.username,
        "display_name": metadata["display_name"],
        "connection": payload.connection,
        "database": metadata["database"],
        "tasy_version": metadata["tasy_version"],
        "establishment": establishment,
        "establishment_name": establishment_name,
        "profile_name": profile_name,
        "profile_code": profile_code,
        "profile_role": profile_role,
        "expires_in": expires_in,
    }


@router.get("/session")
def session(session: dict[str, Any] = Depends(get_current_session)):
    return {
        "username": session["username"],
        "display_name": session.get("display_name", session["username"]),
        "connection": session["connection"],
        "database": session.get("database", session["connection"]),
        "tasy_version": session.get("tasy_version", "Versão indisponível"),
        "establishment": session.get("establishment", 1),
        "establishment_name": session.get(
            "establishment_name", "Estabelecimento não informado"
        ),
        "profile_name": session.get("profile_name", DEFAULT_PROFILE_NAME),
        "profile_code": session.get("profile_code"),
        "profile_role": session.get("profile_role"),
    }


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response, audit_session: str | None = Cookie(default=None)):
    session_data = get_session_data(audit_session)
    if session_data:
        record_audit_event(
            session_data.get("connection", ""),
            session_data,
            category="ACCESS",
            action="logout",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="SESSION",
            http_method="POST",
            endpoint="/auth/logout",
            http_status=204,
        )
    clear_session(audit_session)
    response.delete_cookie(
        SESSION_COOKIE,
        samesite="lax",
        secure=os.getenv("APP_ENV", "development").lower() == "production",
    )
