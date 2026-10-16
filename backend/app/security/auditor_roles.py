"""Regras para autorização baseada no papel efetivo da sessão."""

from fastapi import Depends, HTTPException, status

from app.security.session import require_authenticated_connection


def has_management_role(session: dict) -> bool:
    """Valida o papel efetivo, resolvido por Perfil ou Usuário no login/troca."""
    return str(session.get("profile_role") or "").strip().upper() == "G"


def require_audit_edit_access(
    session: dict = Depends(require_authenticated_connection),
) -> dict:
    """Bloqueia alterações feitas por usuários com papel somente de Visualização."""
    if str(session.get("profile_role") or "").strip().upper() == "V":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="O papel Visualização permite apenas consultar auditorias.",
        )
    return session
