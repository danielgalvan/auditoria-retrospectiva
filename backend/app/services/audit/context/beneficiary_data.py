"""Consulta dos dados do beneficiário vinculados a uma análise."""

from typing import Any

import oracledb


def get_beneficiary_data(
    connection: Any, nr_seq_analise: int, nr_id_transacao: int
) -> dict[str, Any] | None:
    """Obtém os dados do beneficiário diretamente do Oracle, sem mock."""
    cursor = connection.cursor()
    result_cursor = None

    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_BENEFICIARIO",
            [nr_seq_analise, nr_id_transacao, result],
        )
        result_cursor = result.getvalue()
        row = result_cursor.fetchone()

        if row is None:
            return None

        return {
            "beneficiary": row[2],
            "codBeneficiario": str(row[1]),
            "cardNumber": str(row[6]) if len(row) > 6 and row[6] else "",
            "age": row[3],
            "gender": row[5],
            "accommodationType": row[4],
        }
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()
