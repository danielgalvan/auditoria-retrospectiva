"""Endpoints de login, consulta e encerramento de sessão."""

import os
from typing import Any

from fastapi import APIRouter, Cookie, Depends, HTTPException, Response, status
from app.security.session import (
    SESSION_COOKIE,
    clear_session,
    create_session,
    get_current_session,
    get_session_data,
    set_session_cookie,
)
from app.services.auth.tasy.tasy_oauth_client import (
    get_configured_connections,
    get_session_metadata,
    get_tasy_version,
    request_oauth_token,
)
from app.services.auth.tasy.tasy_token_refresh import refresh_tasy_session
from app.services.auth.session.user_establishment_data import DEFAULT_PROFILE_NAME
from app.services.auth.session.user_session_data import (
    get_role_assignment_bootstrap_from_database,
    get_user_establishment_from_database,
    get_user_profile_for_login_from_database,
)
from app.services.observability.audit_event_logging import record_audit_event
from app.schemas.auth import LoginPayload

router = APIRouter(prefix="/auth", tags=["Autenticação"])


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

        metadata = get_session_metadata(
            payload.connection, payload.username, token_data
        )
        metadata["tasy_version"] = get_tasy_version(payload.connection)
        establishment, establishment_name = get_user_establishment_from_database(
            payload.connection,
            payload.username,
        )
        profile_code, profile_name, profile_role = (
            get_user_profile_for_login_from_database(
                payload.connection, payload.username
            )
        )
        role_setup_bootstrap = False
        if not profile_role:
            is_user_role_mode, user_role_setup_pending, profile_bootstrap_role = (
                get_role_assignment_bootstrap_from_database(
                    payload.connection,
                    payload.username,
                    profile_code,
                )
            )
            if is_user_role_mode and profile_bootstrap_role == "G":
                profile_role = profile_bootstrap_role
                role_setup_bootstrap = True
            elif is_user_role_mode:
                clear_session(audit_session)
                response.delete_cookie(
                    SESSION_COOKIE,
                    samesite="lax",
                    secure=os.getenv("APP_ENV", "development").lower() == "production",
                )
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=(
                        "A configuração de papéis por usuário ainda não foi inicializada. "
                        "Acesse com um perfil já configurado como Gestão para cadastrar o primeiro usuário."
                        if user_role_setup_pending
                        else "Seu usuário não possui papel de auditoria configurado. "
                        "Solicite à Gestão a configuração do seu papel para acessar a interface."
                    ),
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
            "tasy_xsrf_token": getattr(token_data, "session_xsrf_token", ""),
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
        "role_setup_bootstrap": role_setup_bootstrap,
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


@router.post("/tasy-session/renewal")
def renew_tasy_session(
    session: dict[str, Any] = Depends(get_current_session),
):
    """Força a renovação Tasy com o refresh token já guardado na sessão local."""
    connection = session["connection"]
    try:
        refresh_tasy_session(connection, session, force=True)
    except HTTPException as error:
        record_audit_event(
            connection,
            session,
            category="ACCESS",
            action="tasy_session_renewal_failed",
            outcome="DENIED" if error.status_code in {401, 403} else "FAILED",
            source="BACKEND",
            resource_type="SESSION",
            http_method="POST",
            endpoint="/auth/tasy-session/renewal",
            http_status=error.status_code,
            error_code=f"HTTP_{error.status_code}",
            error_stage="authentication",
            error_summary="A renovação da sessão Tasy não foi concluída.",
        )
        raise
    except Exception:
        record_audit_event(
            connection,
            session,
            category="ACCESS",
            action="tasy_session_renewal_failed",
            outcome="FAILED",
            source="BACKEND",
            resource_type="SESSION",
            http_method="POST",
            endpoint="/auth/tasy-session/renewal",
            http_status=500,
            error_code="AUTHENTICATION_ERROR",
            error_stage="authentication",
            error_summary="A renovação da sessão Tasy não foi concluída.",
        )
        raise

    record_audit_event(
        connection,
        session,
        category="ACCESS",
        action="tasy_session_renewed",
        outcome="SUCCEEDED",
        source="BACKEND",
        resource_type="SESSION",
        http_method="POST",
        endpoint="/auth/tasy-session/renewal",
        http_status=200,
    )
    return {"renewed": True}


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
