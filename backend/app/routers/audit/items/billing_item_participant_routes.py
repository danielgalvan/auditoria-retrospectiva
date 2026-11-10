from typing import Any

from fastapi import APIRouter, Depends, Query

from app.routers.audit.items.billing_item_decision_route_helpers import (
    execute_billing_item_decision_command,
)
from app.routers.audit.items.billing_items_route_helpers import (
    _require_current_transaction,
)
from app.schemas.audit.billing_item_glosa import BillingItemParticipantReversalPayload
from app.security.auditor_roles import require_audit_edit_access
from app.security.session import require_authenticated_connection
from app.services.audit.items.billing_item_glosa import (
    revert_honoraria_participant_glosa,
)
from app.services.auth.session.user_connection import managed_user_connection


router = APIRouter()


@router.post(
    "/{audit_number}/billing-items/revert-participant-glosa",
    dependencies=[Depends(require_audit_edit_access)],
)
def revert_audit_honoraria_participant_glosa(
    audit_number: int,
    payload: BillingItemParticipantReversalPayload,
    connection: str = Query(...),
    transaction_id: int = Query(..., ge=1),
    session: dict = Depends(require_authenticated_connection),
):
    """Reverte a glosa de um participante e preserva a nova transação."""
    _require_current_transaction(session, audit_number, transaction_id)
    with managed_user_connection(connection, session) as db_connection:

        def command(editability: dict[str, Any] | None) -> dict[str, Any]:
            updated_transaction_id = revert_honoraria_participant_glosa(
                db_connection,
                audit_number=audit_number,
                transaction_id=transaction_id,
                account_number=payload.account_number,
                procedure_account_id=payload.procedure_account_id,
                procedure_participant_id=payload.procedure_participant_id,
                work_item_id=payload.work_item_id,
                motive_id=payload.motive_id,
                notes=payload.notes.strip(),
                establishment=int(session.get("establishment", 1)),
                group_sequence=(editability or {}).get("responsibleGroup"),
                username=session["username"],
            )
            transactions = dict(session.get("audit_billing_transaction_ids") or {})
            transactions[str(audit_number)] = updated_transaction_id
            session["audit_billing_transaction_ids"] = transactions
            session["audit_billing_transaction_id"] = updated_transaction_id
            return {"success": True, "transactionId": updated_transaction_id}

        return execute_billing_item_decision_command(
            db_connection,
            connection_name=connection,
            session=session,
            audit_number=audit_number,
            action="honoraria_participant_glosa_reverted",
            endpoint="/audits/{audit_number}/billing-items/revert-participant-glosa",
            resource_id=payload.procedure_participant_id,
            event_details={
                "account_number": payload.account_number,
                "procedure_account_id": payload.procedure_account_id,
                "procedure_participant_id": payload.procedure_participant_id,
            },
            public_error=(
                "Não foi possível desfazer a glosa do participante. "
                "Atualize a análise e tente novamente."
            ),
            context="Falha ao desfazer glosa de participante.",
            command=command,
        )
