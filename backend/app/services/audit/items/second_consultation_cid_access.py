"""Permissões para edição de CID na ficha de Segunda Consulta."""

from typing import Any

from app.services.audit.items.audit_group_access import (
    is_second_consultation_group_auditor as _is_active_auditor,
)


def is_second_consultation_group_auditor(
    connection: Any,
    audit_number: int,
    group_sequence: int | None,
    username: str | None,
) -> bool:
    """Confirma no Oracle o vínculo ativo ao grupo S atual da análise."""
    return _is_active_auditor(connection, audit_number, group_sequence, username)
