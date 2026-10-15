"""Autorização de Cadastros pelo papel efetivo do usuário ou perfil ativo."""

from fastapi import Depends, HTTPException, Request, status

from app.security.auditor_roles import has_management_role
from app.security.session import require_authenticated_connection
from app.services.admin.profiles.profile_auditors_data import get_profile_catalog_access
from app.services.auth.session.user_connection import get_user_connection


def get_effective_catalog_access(connection, session: dict) -> dict[str, bool]:
    """Combina a configuração atual com o papel efetivo carregado na sessão."""
    access = get_profile_catalog_access(
        connection,
        session["username"],
        session.get("profile_code"),
    )
    if not access["bootstrapMode"]:
        access["canManage"] = access["canManage"] and has_management_role(session)
    return access


def require_profile_catalog_access(
    request: Request,
    session: dict = Depends(require_authenticated_connection),
):
    connection_name = request.query_params.get("connection")
    db_connection = get_user_connection(connection_name, session)
    try:
        access = get_effective_catalog_access(db_connection, session)
    finally:
        db_connection.close()

    if not access["canManage"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Somente usuários com papel Gestão podem acessar Cadastros.",
        )
    return session
