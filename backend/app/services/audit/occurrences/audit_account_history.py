"""Consulta o histórico já registrado para a conta, sem materializar ocorrências."""

from typing import Any

import oracledb

from app.services.common.oracle_values import iso_date_or_none


def get_audit_account_history(
    connection: Any, nr_seq_analise: int, nr_seq_conta: int
) -> list[dict[str, Any]]:
    """Retorna eventos e observações da conta sem alterar estado no Tasy."""
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_OCORRENCIAS_PCK.OBTER_HISTORICO_CONTA",
            [nr_seq_analise, nr_seq_conta, output],
        )
        result_cursor = output.getvalue()
        return [
            {
                "event": str(row[0] or "").strip(),
                "createdAt": iso_date_or_none(row[1]),
                "username": str(row[2] or "").strip(),
                "group": str(row[3] or "").strip(),
                "sequence": str(row[4] or ""),
                "observation": _oracle_text(row[5]),
                "itemType": str(row[6] or "").strip(),
                "occurrenceSequence": str(row[7] or "") if row[7] is not None else None,
            }
            for row in result_cursor.fetchall()
        ]
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def _oracle_text(value: Any) -> str:
    if value is None:
        return ""
    if hasattr(value, "read"):
        value = value.read()
    return str(value)
