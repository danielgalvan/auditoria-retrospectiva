"""Adaptador da decisão de lote para a package Oracle de glosas."""

from typing import Any

from app.schemas.audit.billing_item_glosa import (
    BillingItemBatchEntry,
    BillingItemBatchPayload,
)
from app.services.audit.items.billing_item_glosa import (
    execute_billing_item_batch_decision,
)


def execute_billing_item_entry(
    connection: Any,
    *,
    audit_number: int,
    transaction_id: int,
    payload: BillingItemBatchPayload,
    item: BillingItemBatchEntry,
    establishment: int,
    responsible_group: int | None,
    username: str,
) -> dict[str, Any]:
    """Encaminha um item à package, que aplica as regras e a decisão no Oracle."""
    transaction_id = execute_billing_item_batch_decision(
        connection,
        operation=payload.operation,
        audit_number=audit_number,
        transaction_id=transaction_id,
        account_number=item.account_number,
        procedure_account_id=item.procedure_account_id,
        material_account_id=item.material_account_id,
        procedure_participant_id=item.procedure_participant_id,
        work_item_id=item.work_item_id,
        motive_id=payload.motive_id,
        billed_quantity=item.billed_quantity,
        discounted_quantity=item.discounted_quantity,
        released_quantity=item.released_quantity,
        notes=payload.notes.strip(),
        tiss_motive_id=payload.tiss_motive_id,
        establishment=establishment,
        group_sequence=responsible_group,
        username=username,
    )
    return {"transaction_id": transaction_id}
