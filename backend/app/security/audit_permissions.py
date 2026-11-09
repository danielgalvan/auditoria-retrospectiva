"""Validações de permissão compartilhadas pelos endpoints de auditoria."""

from typing import Any

from fastapi import HTTPException

from app.services.audit.workflow.audit_access_logging import get_audit_access_mode
from app.services.audit.workflow.audit_editability import (
    AuditReadOnlyError,
    ensure_audit_editable,
    get_start_analysis_decision,
)
from app.services.audit.items.billing_item_batch_progress import (
    get_active_billing_item_batch,
)


def ensure_audit_route_editable(
    connection: Any,
    audit_number: int,
    session: dict[str, Any],
    *,
    batch_operation_id: str | None = None,
) -> None:
    """Converte o bloqueio de edição em resposta HTTP padronizada."""
    active_batch = get_active_billing_item_batch(
        connection,
        str(session.get("connection") or ""),
        audit_number,
    )
    if active_batch and active_batch["operationId"] != batch_operation_id:
        raise HTTPException(
            status_code=409,
            detail="Esta análise está somente para leitura enquanto o lote de itens é processado.",
        )
    if get_audit_access_mode(session, audit_number) == "V":
        raise HTTPException(
            status_code=409,
            detail="Esta análise está em modo de visualização.",
        )
    try:
        ensure_audit_editable(
            connection,
            audit_number,
            session["username"],
            get_start_analysis_decision(session, audit_number),
        )
    except AuditReadOnlyError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
