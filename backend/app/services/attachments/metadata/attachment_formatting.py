"""Formatação compartilhada dos metadados de anexos retornados pelo Oracle."""

from typing import Any

from app.formatting import format_pt_br_date


def format_attachment_date(value: Any) -> str:
    return format_pt_br_date(value, "")
