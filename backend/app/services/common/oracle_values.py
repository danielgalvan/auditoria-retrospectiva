"""Normalização de valores OUT retornados por oracledb."""

from datetime import date, datetime
import json
from typing import Any

import oracledb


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
    return iso_date_value(value)


def oracle_text(value: Any) -> str:
    """Converte valores escalares e LOBs Oracle para texto sem NULL."""
    if value is None:
        return ""
    if hasattr(value, "read"):
        value = value.read()
    return str(value)


def json_clob_variable(cursor: Any, value: Any) -> Any:
    """Cria uma variável CLOB com JSON, preservando NULL para payload ausente."""
    result = cursor.var(oracledb.DB_TYPE_CLOB)
    serialized = None if value is None else json.dumps(value, ensure_ascii=False, default=str)
    result.setvalue(0, serialized)
    return result
