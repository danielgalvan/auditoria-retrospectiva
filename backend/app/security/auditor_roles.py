"""Regras para autorização baseada no papel efetivo da sessão."""

from fastapi import Depends, HTTPException, Request, status

from app.security.session import require_authenticated_connection
from app.services.audit.workflow.audit_access_logging import get_audit_access_mode


def has_management_role(session: dict) -> bool:
    """Valida o papel efetivo, resolvido por Perfil ou Usuário no login/troca."""
    return str(session.get("profile_role") or "").strip().upper() == "G"


def require_audit_edit_access(
    request: Request,
    session: dict = Depends(require_authenticated_connection),
) -> dict:
    """Bloqueia alterações feitas por usuários com papel somente de Visualização."""
    if str(session.get("profile_role") or "").strip().upper() == "V":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="O papel Visualização permite apenas consultar auditorias.",
        )
    audit_number = request.path_params.get("audit_number") or request.path_params.get(
        "analysis_sequence"
    )
    if audit_number is not None and get_audit_access_mode(session, int(audit_number)) == "V":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Esta análise está em modo de visualização.",
        )
    return session
