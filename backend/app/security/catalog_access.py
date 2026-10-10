"""Autorização dos cadastros baseada no papel do perfil inicial do Tasy."""

from fastapi import Depends, HTTPException, Request, status

from app.security.session import require_authenticated_connection
from app.services.admin.profiles.profile_auditors_data import get_profile_catalog_access
from app.services.auth.session.user_connection import get_user_connection


def require_profile_catalog_access(
    request: Request,
    session: dict = Depends(require_authenticated_connection),
):
    connection_name = request.query_params.get("connection")
    db_connection = get_user_connection(connection_name, session)
    try:
        access = get_profile_catalog_access(
            db_connection,
            session["username"],
            session.get("profile_code"),
        )
    finally:
        db_connection.close()

    if not access["canManage"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Somente usuários com perfil Gestão podem acessar Cadastros.",
        )
    return session
