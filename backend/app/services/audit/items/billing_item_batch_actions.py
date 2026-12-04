"""Adaptador da decisão de lote para a package Oracle de glosas."""

import json
from typing import Any

import oracledb

from app.schemas.audit.billing_item_glosa import (
    BillingItemBatchEntry,
    BillingItemBatchPayload,
)
from app.services.audit.items.billing_item_glosa import (
    execute_billing_item_batch_decision,
)


def get_billing_item_batch_phases(
    connection: Any, operation: str, items: list[BillingItemBatchEntry]
) -> dict[int, list[str]]:
    """Obtém do Oracle a fase de execução definida para cada item do lote."""
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_GLOSAS_ITENS_PCK.OBTER_ORDEM_LOTE",
            [
                operation,
                json.dumps([item.model_dump() for item in items], separators=(",", ":")),
                output,
            ],
        )
        result_cursor = output.getvalue()
        phases: dict[int, list[str]] = {}
        for client_id, phase in result_cursor.fetchall():
            phases.setdefault(int(phase), []).append(str(client_id))
        return phases
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def get_billing_item_batch_blocked_items(
    connection: Any,
    operation: str,
    items: list[BillingItemBatchEntry],
    failed_participant_procedures: set[int],
    failed_parent_procedures: set[int],
) -> dict[str, str]:
    """Delega ao Oracle a validação das dependências após falha de um item."""
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_GLOSAS_ITENS_PCK.OBTER_BLOQUEIOS_LOTE",
            [
                operation,
                json.dumps([item.model_dump() for item in items], separators=(",", ":")),
                json.dumps(sorted(failed_participant_procedures), separators=(",", ":")),
                json.dumps(sorted(failed_parent_procedures), separators=(",", ":")),
                output,
            ],
        )
        result_cursor = output.getvalue()
        return {
            str(client_id): str(reason)
            for client_id, reason in result_cursor.fetchall()
        }
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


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
