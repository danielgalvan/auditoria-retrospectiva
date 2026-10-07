"""Leitura do identificador da transação de itens faturados na sessão."""


def get_saved_billing_transaction(session: dict, audit_number: int) -> int | None:
    transactions = session.get("audit_billing_transaction_ids") or {}
    transaction_id = transactions.get(str(audit_number))
    if transaction_id is None:
        transaction_id = session.get("audit_billing_transaction_id")
    return int(transaction_id) if transaction_id is not None else None
