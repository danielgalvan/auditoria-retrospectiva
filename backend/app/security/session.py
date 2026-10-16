"""Sessões locais e dependências de autenticação da aplicação."""

import os
import secrets
import time
from typing import Any

from fastapi import Cookie, Depends, HTTPException, Request, Response, status

from app.services.observability.audit_event_logging import record_audit_event
from app.services.audit.workflow.audit_access_logging import end_session_audit_accesses

SESSION_COOKIE = "audit_session"
DEFAULT_SESSION_IDLE_TIMEOUT_SECONDS = 12 * 60 * 60
_sessions: dict[str, dict[str, Any]] = {}


def get_session_idle_timeout_seconds() -> int:
    """Tempo máximo sem atividade antes de encerrar uma sessão local."""
    raw_value = os.getenv(
        "SESSION_IDLE_TIMEOUT_SECONDS", str(DEFAULT_SESSION_IDLE_TIMEOUT_SECONDS)
    )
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


def create_session(data: dict[str, Any]) -> tuple[str, int]:
    """Armazena a sessão local e retorna seu identificador e prazo de expiração."""
    session_id = secrets.token_urlsafe(32)
    idle_timeout = get_session_idle_timeout_seconds()
    _sessions[session_id] = {**data, "expires_at": time.time() + idle_timeout}
    return session_id, idle_timeout


def clear_session(session_id: str | None) -> None:
    if session_id:
        _sessions.pop(session_id, None)


def get_session_data(session_id: str | None) -> dict[str, Any] | None:
    """Retorna a sessão válida sem renovar seu prazo de inatividade."""
    if not session_id:
        return None
    session = _sessions.get(session_id)
    if not session or session.get("expires_at", 0) <= time.time():
        return None
    return session


def get_current_session(
    response: Response,
    audit_session: str | None = Cookie(default=None),
) -> dict[str, Any]:
    session = _sessions.get(audit_session or "")
    if not session or session["expires_at"] <= time.time():
        if session:
            end_session_audit_accesses(session)
            record_audit_event(
                session.get("connection", ""),
                session,
                category="ACCESS",
                action="session_expired",
                outcome="SUCCEEDED",
                resource_type="SESSION",
                http_status=401,
                endpoint="/auth/session",
            )
        clear_session(audit_session)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Sessão inválida ou expirada.",
        )

    idle_timeout = get_session_idle_timeout_seconds()
    session["expires_at"] = time.time() + idle_timeout
    set_session_cookie(response, audit_session, idle_timeout)
    return session


def require_authenticated_connection(
    request: Request, session: dict[str, Any] = Depends(get_current_session)
):
    connection = request.query_params.get("connection")
    if connection != session["connection"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="A conexão não corresponde à sessão autenticada.",
        )
    return session
