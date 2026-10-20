"""Formatação compartilhada dos metadados de anexos retornados pelo Oracle."""

from typing import Any


def format_attachment_date(value: Any) -> str:
    return value.strftime("%d/%m/%Y") if value else ""
