"""Conversão do cursor da listagem nativa para o contrato da API."""

import unicodedata
from datetime import datetime
from decimal import Decimal
from typing import Any


def format_date(value: datetime | None) -> str:
    return value.strftime("%d/%m/%Y") if value else "—"


def format_currency(value: Any) -> str:
    amount = Decimal(str(value or 0))
    return f"R$ {amount:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


def sort_rows_by_analysis_desc(rows: list[tuple[Any, ...]]) -> list[tuple[Any, ...]]:
    return sorted(rows, key=lambda row: int(row[0] or 0), reverse=True)


def map_beneficiary_type(analysis_origin: Any) -> str | None:
    normalized = unicodedata.normalize("NFKD", str(analysis_origin or "").casefold())
    normalized = "".join(char for char in normalized if not unicodedata.combining(char))
    return "interchange" if "intercambio" in normalized else None


def map_interface_rows(
    rows: list[tuple[Any, ...]], transaction_id: int
) -> list[dict[str, Any]]:
    """Converte o cursor da INTERFACE_OBTER_TB_BUSCA_LISTAGEM para a tela."""
    return [
        {
            "nrSeqAnalise": row[0],
            "nrIdTransacao": transaction_id,
            "status": row[15] or "—",
            "responsible": str(row[1] or "").strip() or "—",
            "batch": str(row[2] or "—"),
            "providerProtocolNumber": str(row[25] or "—") if len(row) > 25 else "—",
            "protocol": str(row[17] or "—"),
            "operatorGuide": str(row[18] or "—"),
            "type": str(row[3] or "—"),
            "accountType": str(row[22] or "—"),
            "analysisOrigin": str(row[7] or "—"),
            "beneficiaryType": map_beneficiary_type(row[7]),
            "group": str(row[4] or "—"),
            "provider": str(row[5] or "").strip() or "—",
            "providerCode": str(row[24] or "").strip() if len(row) > 24 else "",
            "beneficiary": str(row[19] or "—"),
            "cardNumber": str(row[20] or "—"),
            # Alias compatível para detalhes que ainda recebem o objeto da listagem.
            "codBeneficiario": str(row[20] or "—"),
            "receivedDate": format_date(row[8]),
            "startDate": format_date(row[21] or row[9]),
            "endDate": format_date(row[10]),
            "presentedValue": format_currency(row[11]),
            "calculatedValue": format_currency(row[12]),
            "discountedValue": format_currency(row[13]),
            "releasedValue": format_currency(row[14]),
            "analysisDeadline": format_date(row[23]),
        }
        for row in rows
    ]
