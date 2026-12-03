"""Formatação comum dos valores exibidos na listagem de auditorias."""

from datetime import datetime
from typing import Any

from app.formatting import format_pt_br_currency, format_pt_br_date


def format_audit_date(value: datetime | None, empty_value: str = "—") -> str:
    return format_pt_br_date(value, empty_value)


def format_audit_currency(value: Any) -> str:
    return format_pt_br_currency(value)
