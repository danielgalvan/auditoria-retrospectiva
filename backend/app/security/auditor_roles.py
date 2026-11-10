"""Regras para autorização baseada no papel efetivo da sessão."""

from fastapi import Depends, HTTPException, Request, status

from app.database.connection import get_connection
from app.security.session import require_authenticated_connection
from app.services.audit.workflow.audit_access_logging import get_audit_access_mode
from app.services.audit.items.billing_item_batch_progress import (
    is_billing_item_batch_running,
)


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
    connection = request.query_params.get("connection") or session.get("connection")
    if audit_number is not None and connection:
        batch_connection = get_connection(str(connection))
        try:
            batch_running = is_billing_item_batch_running(
                batch_connection, str(connection), int(audit_number)
            )
        finally:
            batch_connection.close()
        if batch_running:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Esta análise está somente para leitura enquanto o lote de itens é processado.",
            )
    if audit_number is not None and get_audit_access_mode(session, int(audit_number)) == "V":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Esta análise está em modo de visualização.",
        )
    return session
