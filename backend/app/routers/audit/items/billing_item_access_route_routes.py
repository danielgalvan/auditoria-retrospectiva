from typing import Any

from fastapi import APIRouter, Depends, Query

from app.routers.audit.items.billing_item_decision_route_helpers import (
    execute_billing_item_decision_command,
)
from app.routers.audit.items.billing_items_route_helpers import (
    _require_current_transaction,
)
from app.schemas.audit.billing_item_access_route import BillingItemAccessRoutePayload
from app.security.auditor_roles import require_audit_edit_access
from app.security.session import require_authenticated_connection
from app.services.audit.items.billing_item_access_route import (
    update_billing_item_access_route,
)
from app.services.auth.session.user_connection import managed_user_connection


router = APIRouter()


@router.put(
    "/{audit_number}/billing-items/access-route",
    dependencies=[Depends(require_audit_edit_access)],
)
def update_audit_billing_item_access_route(
    audit_number: int,
    payload: BillingItemAccessRoutePayload,
    connection: str = Query(...),
    transaction_id: int = Query(..., ge=1),
    session: dict = Depends(require_authenticated_connection),
):
    """Atualiza a via de acesso e registra a decisão na auditoria."""
    _require_current_transaction(session, audit_number, transaction_id)
    with managed_user_connection(connection, session) as db_connection:

        def command(editability: dict[str, Any] | None) -> dict[str, bool]:
            update_billing_item_access_route(
                db_connection,
                audit_number=audit_number,
                transaction_id=transaction_id,
                account_number=payload.account_number,
                procedure_account_id=payload.procedure_account_id,
                group_sequence=int((editability or {})["responsibleGroup"]),
                establishment=int(session.get("establishment", 1)),
                access_route_code=payload.access_route_code,
                username=session["username"],
            )
            return {"success": True}

        return execute_billing_item_decision_command(
            db_connection,
            connection_name=connection,
            session=session,
            audit_number=audit_number,
            action="billing_item_access_route_changed",
            endpoint="/audits/{audit_number}/billing-items/access-route",
            resource_id=payload.procedure_account_id,
            event_details={
                "account_number": payload.account_number,
                "procedure_account_id": payload.procedure_account_id,
                "access_route_code": payload.access_route_code,
            },
            public_error=(
                "Não foi possível alterar a via de acesso. "
                "Atualize a análise e tente novamente."
            ),
            context="Falha ao alterar a via de acesso do item faturado.",
            command=command,
        )
