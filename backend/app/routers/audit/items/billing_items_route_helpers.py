"""Funções de suporte compartilhadas pelos endpoints de itens faturados."""

from fastapi import HTTPException

from app.services.audit.items.billing_item_transactions import get_saved_billing_transaction


def _require_current_transaction(
    session: dict, audit_number: int, transaction_id: int
) -> None:
    if get_saved_billing_transaction(session, audit_number) != transaction_id:
        raise HTTPException(
            status_code=409,
            detail="A transação de itens faturados não pertence à sessão atual.",
        )
