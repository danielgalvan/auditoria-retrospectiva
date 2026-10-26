"""Decisões de glosa em itens das guias de autorização antecipada."""

from typing import Any

from app.services.audit.occurrences.audit_discount_reasons_data import (
    get_audit_discount_reasons,
)


_ITEM_TABLES = {
    "PROCEDIMENTO": ("PLS_GUIA_PLANO_PROC", 1),
    "MATERIAL": ("PLS_GUIA_PLANO_MAT", 2),
}


def gloss_advance_audit_item(
    connection: Any,
    *,
    beneficiary_id: int,
    guide_sequence: int,
    item_sequence: int,
    item_type: str,
    motive_id: int,
    notes: str,
    establishment: int,
    username: str,
) -> None:
    """Registra glosa total do item usando a rotina nativa de autorização do Tasy."""
    table_name, tasy_item_type = _item_table(item_type)
    _validate_advance_item(
        connection,
        table_name,
        beneficiary_id,
        guide_sequence,
        item_sequence,
        require_glosed=False,
    )

    available_reasons = get_audit_discount_reasons(
        connection,
        establishment,
        motive_type="N",
    )
    if not any(reason["id"] == str(motive_id) for reason in available_reasons):
        raise ValueError("Selecione um motivo de glosa ativo e habilitado.")

    cursor = connection.cursor()
    try:
        cursor.callproc(
            "PLS_GUIA_ITEM_LIB_AUDITORIA",
            [item_sequence, tasy_item_type, motive_id, notes.strip(), "M", username],
        )
    finally:
        cursor.close()


def undo_advance_audit_item_glosa(
    connection: Any,
    *,
    beneficiary_id: int,
    guide_sequence: int,
    item_sequence: int,
    item_type: str,
    username: str,
) -> None:
    """Reverte a glosa do item pela rotina nativa de desfazer auditoria do Tasy."""
    table_name, tasy_item_type = _item_table(item_type)
    _validate_advance_item(
        connection,
        table_name,
        beneficiary_id,
        guide_sequence,
        item_sequence,
        require_glosed=True,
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
    try:
        return _ITEM_TABLES[item_type]
    except KeyError as error:
        raise ValueError("Tipo de item de guia inválido.") from error


def _validate_advance_item(
    connection: Any,
    table_name: str,
    beneficiary_id: int,
    guide_sequence: int,
    item_sequence: int,
    *,
    require_glosed: bool,
) -> None:
    cursor = connection.cursor()
    try:
        cursor.execute(
            f"""
            SELECT NVL(item.ie_status, 'A'), guia.ie_status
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
        raise ValueError("O item não pertence a uma guia ativa deste beneficiário.")

    item_status = str(row[0] or "A").strip().upper()
    guide_status = str(row[1] or "").strip()
    if guide_status == "3":
        raise ValueError("A guia está cancelada e não aceita alterações.")
    if require_glosed and item_status != "M":
        raise ValueError("O item não está glosado.")
    if not require_glosed and item_status == "M":
        raise ValueError("O item já está glosado.")
