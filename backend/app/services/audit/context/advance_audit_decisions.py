"""Grava ou desfaz a decisão de um item de guia de autorização antecipada."""

from decimal import Decimal
from typing import Any


_ITEM_TABLES = {
    # PLS_GUIA_ITEM_LIB_AUDITORIA recebe 1 para procedimento e 2 para material.
    "PROCEDIMENTO": ("pls_guia_plano_proc", 1),
    "MATERIAL": ("pls_guia_plano_mat", 2),
}
_GUIDE_STATUS_IN_ANALYSIS = "2"


def save_advance_audit_item_decision(
    connection: Any,
    *,
    beneficiary_id: int,
    guide_sequence: int,
    item_sequence: int,
    item_type: str,
    authorized_quantity: Decimal,
    notes: str,
    username: str,
) -> None:
    """Registra a quantidade autorizada e a decisão do item pelas rotinas Tasy."""
    if not notes or not notes.strip():
        raise ValueError("Informe a justificativa da decisão.")

    table_name, tasy_item_type = _item_table(item_type)
    has_previous_decision, requested_quantity = _validate_advance_item(
        connection,
        table_name,
        beneficiary_id,
        guide_sequence,
        item_sequence,
        require_decision=False,
    )
    authorized_quantity = Decimal(str(authorized_quantity))
    requested_quantity = Decimal(str(requested_quantity or 0))
    if requested_quantity <= 0:
        raise ValueError("O item não possui quantidade solicitada válida.")
    if authorized_quantity > requested_quantity:
        raise ValueError(
            "A quantidade autorizada não pode exceder a quantidade solicitada."
        )

    cursor = connection.cursor()
    try:
        if has_previous_decision:
            cursor.callproc(
                "PLS_DESFAZER_AUDITORIA_ITEM",
                [item_sequence, tasy_item_type, username],
            )
        if authorized_quantity > 0:
            cursor.callproc(
                "PLS_ALTERAR_QT_AUTORIZADA",
                [
                    item_sequence,
                    authorized_quantity,
                    "P" if item_type == "PROCEDIMENTO" else "M",
                    username,
                ],
            )
        cursor.callproc(
            "PLS_GUIA_ITEM_LIB_AUDITORIA",
            [
                item_sequence,
                tasy_item_type,
                None,
                notes.strip(),
                "P" if authorized_quantity > 0 else "M",
                username,
            ],
        )
    finally:
        cursor.close()


def undo_advance_audit_item_decision(
    connection: Any,
    *,
    beneficiary_id: int,
    guide_sequence: int,
    item_sequence: int,
    item_type: str,
    username: str,
) -> None:
    """Reverte a decisão do item pela rotina nativa do Tasy."""
    table_name, tasy_item_type = _item_table(item_type)
    _validate_advance_item(
        connection,
        table_name,
        beneficiary_id,
        guide_sequence,
        item_sequence,
        require_decision=True,
    )

    cursor = connection.cursor()
    try:
        cursor.callproc(
            "PLS_DESFAZER_AUDITORIA_ITEM",
            [item_sequence, tasy_item_type, username],
        )
    finally:
        cursor.close()


def _item_table(item_type: str) -> tuple[str, int]:
    item = _ITEM_TABLES.get(item_type)
    if item is None:
        raise ValueError("Tipo de item inválido.")
    return item


def _validate_advance_item(
    connection: Any,
    table_name: str,
    beneficiary_id: int,
    guide_sequence: int,
    item_sequence: int,
    *,
    require_decision: bool,
) -> tuple[bool, Decimal | int | float | None]:
    cursor = connection.cursor()
    try:
        cursor.execute(
            f"""
            SELECT guia.ie_status,
                   guia.dt_autorizacao,
                   item.dt_liberacao,
                   item.qt_solicitada
              FROM {table_name} item
              JOIN pls_guia_plano guia
                ON guia.nr_sequencia = item.nr_seq_guia
             WHERE item.nr_sequencia = :item_sequence
               AND item.nr_seq_guia = :guide_sequence
               AND guia.nr_seq_segurado = :beneficiary_id
            """,
            item_sequence=item_sequence,
            guide_sequence=guide_sequence,
            beneficiary_id=beneficiary_id,
        )
        row = cursor.fetchone()
    finally:
        cursor.close()

    if row is None:
        raise ValueError("O item não pertence a uma guia deste beneficiário.")

    guide_status = str(row[0] or "").strip()
    guide_authorized_at = row[1]
    has_decision = row[2] is not None
    requested_quantity = row[3]
    # A decisão continua editável sem data de autorização ou enquanto a guia estiver em análise.
    if guide_authorized_at is not None and guide_status != _GUIDE_STATUS_IN_ANALYSIS:
        raise ValueError(
            "A guia já foi autorizada e não aceita alteração das decisões dos itens."
        )
    if require_decision and not has_decision:
        raise ValueError("O item não possui uma decisão para desfazer.")
    return has_decision, requested_quantity
