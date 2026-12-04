"""Regras para autorização baseada no papel efetivo da sessão."""

from fastapi import Depends, HTTPException, Request, status

from app.database.connection import get_connection
from app.security.session import require_authenticated_connection
from app.services.admin.profiles.profile_auditors_data import get_profile_catalog_access
from app.services.audit.items.audit_group_access import profile_can_edit_audits
from app.services.audit.items.billing_item_batch_progress import (
    is_billing_item_batch_running,
)
from app.services.audit.workflow.audit_access_logging import get_audit_access_mode


def has_management_role(session: dict) -> bool:
    """Consulta ao Oracle se o papel efetivo pode administrar a interface."""
    connection_name = session.get("connection")
    username = str(session.get("username") or "").strip()
    if not connection_name or not username:
        return False
    db_connection = get_connection(str(connection_name))
    try:
        access = get_profile_catalog_access(
            db_connection, username, session.get("profile_code")
        )
        return bool(access["canManage"])
    finally:
        db_connection.close()


def require_profile_edit_access(
    session: dict = Depends(require_authenticated_connection),
) -> dict:
    """Valida no Oracle se o papel pode gravar decisões na interface."""
    connection_name = session.get("connection")
    if not connection_name:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Não foi possível validar o acesso à auditoria.",
        )
    db_connection = get_connection(str(connection_name))
    try:
        if not profile_can_edit_audits(db_connection, session.get("profile_role")):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="O papel Visualização permite apenas consultar auditorias.",
            )
    finally:
        db_connection.close()
    return session


def require_audit_edit_access(
    request: Request,
    session: dict = Depends(require_authenticated_connection),
) -> dict:
    """Bloqueia alterações conforme o papel efetivo validado pelo Oracle."""
    audit_number = request.path_params.get("audit_number") or request.path_params.get(
        "analysis_sequence"
    )
    connection = request.query_params.get("connection") or session.get("connection")
    if not connection:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Não foi possível validar o acesso à auditoria.",
        )
    batch_connection = get_connection(str(connection))
    try:
        if not profile_can_edit_audits(batch_connection, session.get("profile_role")):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="O papel Visualização permite apenas consultar auditorias.",
            )
        if audit_number is not None:
            batch_running = is_billing_item_batch_running(
                batch_connection, str(connection), int(audit_number)
            )
            if batch_running:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Esta análise está somente para leitura enquanto o lote de itens é processado.",
                )
    finally:
        batch_connection.close()
    if (
        audit_number is not None
        and get_audit_access_mode(session, int(audit_number)) == "V"
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Esta análise está em modo de visualização.",
        )
    return session
