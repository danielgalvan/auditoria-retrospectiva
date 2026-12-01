"""Fluxo comum de autorização, auditoria e erros das rotas de decisão."""

from collections.abc import Callable
from typing import Any

from fastapi import HTTPException

from app.errors.http import internal_http_error, sanitize_http_error_detail
from app.security.audit_permissions import ensure_audit_route_editable
from app.services.audit.workflow.audit_editability import get_audit_editability
from app.services.observability.audit_event_logging import record_audit_event


def execute_billing_item_decision_command(
    db_connection: Any,
    *,
    connection_name: str,
    session: dict[str, Any],
    audit_number: int,
    action: str,
    endpoint: str,
    resource_id: Any,
    event_details: dict[str, Any],
    public_error: str,
    context: str,
    command: Callable[[dict[str, Any] | None], Any],
    requires_editability: bool = True,
) -> Any:
    """Executa uma decisão com o mesmo controle de erro e trilha de auditoria."""
    try:
        ensure_audit_route_editable(db_connection, audit_number, session)
        editability = (
            get_audit_editability(db_connection, audit_number, session.get("username"))
            if requires_editability
            else None
        )
        result = command(editability)
        record_audit_event(
            connection_name,
            session,
            category="CHANGE",
            action=action,
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="ANALYSIS_ITEM",
            resource_id=resource_id,
            http_method="POST",
            endpoint=endpoint,
            http_status=200,
            details={"audit_number": audit_number, **event_details},
        )
        return result
    except ValueError as error:
        db_connection.rollback()
        raise HTTPException(
            status_code=422,
            detail=sanitize_http_error_detail(str(error)),
        ) from error
    except HTTPException:
        raise
    except Exception as error:
        db_connection.rollback()
        raise internal_http_error(
            error,
            detail=public_error,
            context=context,
        ) from error
