"""Utilitários compartilhados pelas consultas e comandos de mensagens."""

from datetime import date, datetime
from typing import Any

MESSAGE_DIRECTIONS = frozenset(("sent", "received"))


def validate_message_direction(direction: str) -> None:
    if direction not in MESSAGE_DIRECTIONS:
        raise ValueError("Direção de mensagem inválida")


def serialize_value(value: Any) -> Any:
    return value.isoformat() if isinstance(value, (datetime, date)) else value


def as_text(value: Any) -> str:
    if hasattr(value, "read"):
        return value.read()
    return str(value or "")
