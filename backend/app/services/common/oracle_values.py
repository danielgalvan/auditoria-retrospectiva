"""Normalização de valores OUT retornados por oracledb."""

from datetime import date, datetime
from typing import Any


def scalar_out(value):
    """Aceita OUT escalar e os formatos tuple/lista usados por doubles antigos."""
    return value[0] if isinstance(value, (tuple, list)) else value


def iso_date_value(value: Any) -> str | None:
    """Converte datas do Oracle para ISO e preserva valores legados em texto."""
    if value is None:
        return None
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    return str(value)


def iso_date_or_none(value: date | datetime | None) -> str | None:
    """Serializa uma data Oracle opcional sem inventar valor para campos vazios."""
    return value.isoformat() if value else None
