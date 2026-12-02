"""Acesso à área de auditorias de Segunda Consulta."""

from typing import Any

from app.services.audit.items.audit_group_access import (
    has_active_second_consultation_group_access as _has_access,
)


def has_active_second_consultation_group_access(
    connection: Any,
    establishment: int,
    username: str | None,
    profile_role: str | None = None,
) -> bool:
    """Consulta no Oracle o acesso à área configurada para 2ª Consulta."""
    return _has_access(connection, establishment, username, profile_role)
