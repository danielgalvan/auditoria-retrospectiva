"""Aplica a decisão padrão da Segunda Consulta aos itens da guia."""

from typing import Any

import oracledb

from app.services.audit.items.billing_item_transactions import (
    get_saved_billing_transaction,
)
from app.services.audit.items.billing_items_data import (
    activate_billing_items,
    has_billing_items_source,
)


def apply_second_consultation_item_decision(
    connection: Any,
    audit_number: int,
    guide_sequence: int,
    decision: str,
    complement: str,
    username: str,
    session: dict[str, Any],
    group_sequence: int,
    establishment: int,
) -> int:
    """Valida o motivo cadastrado e aplica glosa/liberação nos itens pendentes."""
    if not has_billing_items_source(connection, audit_number):
        raise ValueError(
            "Os itens da conta não estão disponíveis para esta análise. "
            "Nenhum item foi alterado."
        )

    transaction_id = get_saved_billing_transaction(session, audit_number)
    if transaction_id is None:
        transaction_id = activate_billing_items(connection, audit_number, username)
        transactions = dict(session.get("audit_billing_transaction_ids") or {})
        transactions[str(audit_number)] = transaction_id
        session["audit_billing_transaction_ids"] = transactions
        session["audit_billing_transaction_id"] = transaction_id

    cursor = connection.cursor()
    try:
        processed_items = cursor.var(int)
        cursor.callproc(
            "INTERFACE_AUDITORIA_GLOSAS_PCK.APLICAR_DECISAO_SEGUNDA_CONSULTA_GUIA",
            [
                audit_number,
                transaction_id,
                guide_sequence,
                decision,
                group_sequence,
                establishment,
                username.strip().upper(),
                complement.strip() or None,
                processed_items,
            ],
        )
        return int(processed_items.getvalue() or 0)
    except oracledb.DatabaseError as error:
        connection.rollback()
        detail = error.args[0] if error.args else None
        if getattr(detail, "code", None) in {20026, 20029}:
            message = str(getattr(detail, "message", "")).splitlines()[0]
            raise ValueError(message.split(": ", 1)[-1]) from error
        raise
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()
