"""Alteração de status das ocorrências de itens de auditoria antecipada."""

from typing import Any


_ITEM_TABLES = {
    "PROCEDIMENTO": {
        "table": "pls_guia_plano_proc",
        "guide_column": "nr_seq_guia",
        "audit_item_origin": "nr_seq_proc_origem",
    },
    "MATERIAL": {
        "table": "pls_guia_plano_mat",
        "guide_column": "nr_seq_guia",
        "audit_item_origin": "nr_seq_mat_origem",
    },
}
_OCCURRENCE_TABLES = {
    "G": {
        "table": "pls_guia_glosa",
        "audit_occurrence_column": "nr_seq_glosa",
    },
    "O": {
        "table": "pls_ocorrencia_benef",
        "audit_occurrence_column": "nr_seq_ocorrencia_benef",
    },
}


def update_advance_audit_occurrence_status(
    connection: Any,
    *,
    beneficiary_id: int,
    guide_sequence: int,
    item_sequence: int,
    item_type: str,
    occurrence_sequence: int,
    occurrence_type: str,
    active: bool,
    group_sequence: int,
    username: str,
) -> None:
    """Altera o status da ocorrência pelo fluxo nativo da auditoria Tasy da guia."""
    item = _ITEM_TABLES.get(item_type)
    occurrence = _OCCURRENCE_TABLES.get(occurrence_type)
    if item is None or occurrence is None:
        raise ValueError("Item ou tipo de ocorrência inválido.")

    source_item_column = (
        "nr_seq_guia_proc" if item_type == "PROCEDIMENTO" else "nr_seq_guia_mat"
    )
    source_occurrence_item_column = (
        source_item_column
        if occurrence_type == "G"
        else ("nr_seq_proc" if item_type == "PROCEDIMENTO" else "nr_seq_mat")
    )
    target_status = "N" if active else "L"
    cursor = connection.cursor()
    try:
        cursor.execute(
            f"""
            SELECT audit_item.nr_sequencia,
                   audit_occurrence.ie_status
              FROM pls_auditoria audit_hdr
              JOIN pls_auditoria_item audit_item
                ON audit_item.nr_seq_auditoria = audit_hdr.nr_sequencia
              JOIN pls_analise_ocor_glosa_aut audit_occurrence
                ON audit_occurrence.nr_seq_aud_item = audit_item.nr_sequencia
              JOIN {occurrence['table']} source_occurrence
                ON source_occurrence.nr_sequencia = :occurrence_sequence
               AND source_occurrence.{source_occurrence_item_column} = :item_sequence
              JOIN {item['table']} source_item
                ON source_item.nr_sequencia = :item_sequence
               AND source_item.{item['guide_column']} = :guide_sequence
             WHERE audit_hdr.nr_sequencia = (
                       SELECT MAX(active_audit.nr_sequencia)
                         FROM pls_auditoria active_audit
                        WHERE active_audit.nr_seq_guia = :guide_sequence
                          AND active_audit.nr_seq_segurado = :beneficiary_id
                          AND active_audit.dt_liberacao IS NULL
                   )
               AND audit_hdr.nr_seq_guia = :guide_sequence
               AND audit_hdr.nr_seq_segurado = :beneficiary_id
               AND audit_hdr.dt_liberacao IS NULL
               AND audit_item.{item['audit_item_origin']} = :item_sequence
               AND audit_occurrence.{occurrence['audit_occurrence_column']} = :occurrence_sequence
            """,
            occurrence_sequence=occurrence_sequence,
            item_sequence=item_sequence,
            guide_sequence=guide_sequence,
            beneficiary_id=beneficiary_id,
        )
        row = cursor.fetchone()
        if row is None:
            raise ValueError(
                "Não foi encontrada uma ocorrência analisável em uma auditoria ativa desta guia."
            )

        audit_item_sequence = int(row[0])
        cursor.callproc(
            "PLS_ATUALIZAR_STATUS_ITEM_AUD",
            [audit_item_sequence, group_sequence, target_status, "I", username],
        )

        cursor.execute(
            f"""
            SELECT MAX(ie_status)
              FROM pls_analise_ocor_glosa_aut
             WHERE nr_seq_aud_item = :audit_item_sequence
               AND {occurrence['audit_occurrence_column']} = :occurrence_sequence
            """,
            audit_item_sequence=audit_item_sequence,
            occurrence_sequence=occurrence_sequence,
        )
        updated_status = cursor.fetchone()[0]
        if str(updated_status or "").strip().upper() != target_status:
            raise ValueError(
                "O Tasy não aplicou a alteração para o grupo responsável por esta ocorrência."
            )
    finally:
        cursor.close()
