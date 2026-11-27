"""Controle de acesso de leitura à área principal de auditorias."""

from fastapi import Depends, HTTPException, Request, status

from app.security.auditor_roles import has_management_role
from app.security.session import require_authenticated_connection
from app.services.audit.items.audit_group_access import (
    has_active_regular_audit_group_access,
)
from app.services.auth.session.user_connection import managed_user_connection


def can_access_audit_area(connection_name: str, session: dict) -> bool:
    """Gestão vê todos os grupos; os demais precisam de vínculo ativo em grupo comum."""
    if has_management_role(session):
        return True

    with managed_user_connection(connection_name, session) as db_connection:
        return has_active_regular_audit_group_access(
            db_connection,
            int(session.get("establishment", 1)),
            session.get("username"),
        )


def require_audit_area_access(
    request: Request,
    session: dict = Depends(require_authenticated_connection),
) -> dict:
    connection_name = request.query_params.get("connection")
    if not connection_name or not can_access_audit_area(connection_name, session):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="A área Auditar exige papel Gestão ou vínculo ativo em um grupo de auditoria.",
        )
    return session
