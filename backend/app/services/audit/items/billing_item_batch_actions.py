"""Executa a decisão individual correspondente a um item do lote."""

from typing import Any, Callable

from app.schemas.audit.billing_item_glosa import (
    BillingItemBatchEntry,
    BillingItemBatchPayload,
)


_ACTIONS_WITH_TISS = {"gloss", "release", "undo_release"}


def _add_tiss_glosa(
    connection: Any,
    *,
    audit_number: int,
    transaction_id: int,
    item: BillingItemBatchEntry,
    tiss_motive_id: int,
    establishment: int,
    username: str,
    responsible_group: int | None,
    add_tiss_glosa: Callable[..., Any],
    activate_occurrences: Callable[..., Any],
) -> None:
    try:
        add_tiss_glosa(
            connection,
            audit_number=audit_number,
            transaction_id=transaction_id,
            account_number=item.account_number,
            procedure_account_id=item.procedure_account_id,
            material_account_id=item.material_account_id,
            procedure_participant_id=item.procedure_participant_id,
            tiss_motive_id=tiss_motive_id,
            establishment=establishment,
            username=username,
        )
    except ValueError as error:
        # Uma tentativa anterior pode ter gravado a glosa TISS antes de falhar
        # ao aplicar a decisão. Reutilizamos esse registro ativo.
        if "já está ativo para o item" not in str(error).casefold():
            raise

    activate_occurrences(
        connection,
        audit_number,
        item.account_number,
        responsible_group,
        username,
        item.procedure_account_id,
        item.material_account_id,
        item.procedure_participant_id,
        "S",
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
    add_tiss_glosa: Callable[..., Any],
    activate_occurrences: Callable[..., Any],
    gloss_item: Callable[..., Any],
    release_item: Callable[..., Any],
    revert_participant_glosa: Callable[..., Any],
) -> dict[str, Any]:
    """Executa as chamadas Tasy de glosa, liberação ou reversão do item."""
    participant = item.procedure_participant_id is not None
    decision_context = {
        "audit_number": audit_number,
        "transaction_id": transaction_id,
        "account_number": item.account_number,
        "procedure_account_id": item.procedure_account_id,
        "material_account_id": item.material_account_id,
        "procedure_participant_id": item.procedure_participant_id,
        "motive_id": payload.motive_id,
        "notes": payload.notes.strip(),
        "establishment": establishment,
        "group_sequence": responsible_group,
        "username": username,
    }

    if payload.operation in _ACTIONS_WITH_TISS:
        if payload.tiss_motive_id is None:
            raise ValueError("Selecione um motivo TISS para os itens.")
        _add_tiss_glosa(
            connection,
            audit_number=audit_number,
            transaction_id=transaction_id,
            item=item,
            tiss_motive_id=payload.tiss_motive_id,
            establishment=establishment,
            username=username,
            responsible_group=responsible_group,
            add_tiss_glosa=add_tiss_glosa,
            activate_occurrences=activate_occurrences,
        )

    if payload.operation in {"gloss", "undo_release"}:
        if payload.operation == "gloss":
            quantity = 1 if participant else item.discounted_quantity
            if quantity is None or quantity <= 0:
                raise ValueError("O item não possui quantidade pendente para glosar.")
        else:
            quantity = 1 if participant else item.billed_quantity
            if quantity <= 0:
                raise ValueError("O item não possui quantidade apresentada.")
        gloss_item(connection, **decision_context, discounted_quantity=quantity)
    elif payload.operation == "release":
        quantity = item.released_quantity
        if quantity is None or quantity <= 0:
            raise ValueError("O item não possui quantidade pendente para liberar.")
        release_item(connection, **decision_context, released_quantity=quantity)
    elif payload.operation == "undo_gloss":
        quantity = 1 if participant else item.billed_quantity
        if quantity <= 0:
            raise ValueError("O item não possui quantidade apresentada.")
        if participant:
            if item.procedure_account_id is None or item.work_item_id is None:
                raise ValueError(
                    "Não foi possível identificar o participante para desfazer a glosa."
                )
            transaction_id = revert_participant_glosa(
                connection,
                audit_number=audit_number,
                transaction_id=transaction_id,
                account_number=item.account_number,
                procedure_account_id=item.procedure_account_id,
                procedure_participant_id=item.procedure_participant_id,
                work_item_id=item.work_item_id,
                motive_id=payload.motive_id,
                notes=payload.notes.strip(),
                establishment=establishment,
                group_sequence=responsible_group,
                username=username,
            )
        else:
            release_item(connection, **decision_context, released_quantity=quantity)

    return {"transaction_id": transaction_id}
