"""Formatadores compartilhados de valores apresentados pela aplicação."""

from datetime import date, datetime
from decimal import Decimal
from typing import Any


def format_pt_br_currency(value: Any) -> str:
    amount = Decimal(str(value or 0))
    return f"R$ {amount:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


def format_pt_br_date(value: date | datetime | None, fallback: str = "") -> str:
    return value.strftime("%d/%m/%Y") if value else fallback
