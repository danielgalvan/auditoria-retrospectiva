"""Consulta do lote de faturamento vinculado à análise."""

from datetime import datetime
from typing import Any

import oracledb


def format_date(value: datetime | None) -> str:
    return value.strftime("%d/%m/%Y") if value else "N/A"


def format_phone(country_code: Any, area_code: Any, number: Any) -> str:
    """Formata o telefone cadastrado na pessoa jurídica."""
    digits = "".join(
        character for character in str(number or "") if character.isdigit()
    )
    area_digits = "".join(
        character for character in str(area_code or "") if character.isdigit()
    )
    country_digits = "".join(
        character for character in str(country_code or "") if character.isdigit()
    )

    if not digits:
        return "N/A"

    if area_digits and digits.startswith(area_digits):
        digits = digits[len(area_digits) :]

    if len(digits) in (8, 9):
        digits = f"{digits[:-4]}-{digits[-4:]}"

    parts = []
    if country_digits:
        parts.append(f"+{country_digits}")
    if area_digits:
        parts.append(f"({area_digits})")
    parts.append(digits)
    return " ".join(parts)


def get_billing_batch_data(
    connection: Any, nr_seq_analise: int, nr_id_transacao: int
) -> dict[str, str] | None:
    """Obtém o número técnico do lote/protocolo diretamente do Oracle."""
    cursor = connection.cursor()
    result_cursor = None

    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_LOTE_FATURAMENTO",
            [nr_seq_analise, nr_id_transacao, result],
        )
        result_cursor = result.getvalue()
        row = result_cursor.fetchone()

        if row is None:
            return None

        return {
            "batchNumber": str(row[0]) if row[0] is not None else "N/A",
            "protocol": str(row[1]) if row[1] is not None else "N/A",
            "providerGuideNumber": str(row[2]) if row[2] is not None else "N/A",
            "providerBatchNumber": str(row[3]) if row[3] is not None else "N/A",
            "guideNumber": str(row[4]) if row[4] is not None else "N/A",
            "provider": str(row[5] or "").strip() or "N/A",
            "invoice": str(row[6]) if row[6] is not None else "N/A",
            "billingDate": format_date(row[7]),
            "billingStartDate": format_date(row[8]),
            "billingEndDate": format_date(row[9]),
            "registrationUser": str(row[11] or row[10] or "").strip() or "N/A",
            "authorization": str(row[12]) if row[12] is not None else "N/A",
            "phone": format_phone(row[13], row[14], row[15]),
            "email": str(row[16] or "").strip() or "N/A",
        }
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()
