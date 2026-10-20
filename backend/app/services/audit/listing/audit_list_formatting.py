"""Formatação comum dos valores exibidos na listagem de auditorias."""

from datetime import datetime
from decimal import Decimal
from typing import Any


def format_audit_date(value: datetime | None, empty_value: str = "—") -> str:
    return value.strftime("%d/%m/%Y") if value else empty_value


def format_audit_currency(value: Any) -> str:
    amount = Decimal(str(value or 0))
    return f"R$ {amount:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
