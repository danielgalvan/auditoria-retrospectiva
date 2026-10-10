"""Validações de permissão compartilhadas pelos endpoints de auditoria."""

from typing import Any

from fastapi import HTTPException

from app.services.audit.workflow.audit_editability import (
    AuditReadOnlyError,
    ensure_audit_editable,
    get_start_analysis_decision,
)


def ensure_audit_route_editable(
    connection: Any, audit_number: int, session: dict[str, Any]
) -> None:
    """Converte o bloqueio de edição em resposta HTTP padronizada."""
    try:
        ensure_audit_editable(
            connection,
            audit_number,
            session["username"],
            get_start_analysis_decision(session, audit_number),
        )
    except AuditReadOnlyError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
