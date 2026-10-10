"""Assunção de auditoria pelo grupo responsável."""

from typing import Any


def assume_audit(
    connection: Any, audit_number: int, group_number: int, username: str
) -> dict[str, str]:
    """Executa a interface Oracle e devolve os retornos técnicos da rotina."""
    cursor = connection.cursor()
    try:
        description = cursor.var(str, size=4000)
        return_type = cursor.var(str, size=4000)
        cursor.callproc(
            "INTERFACE_AUDITORIA_ACOES_PCK.ASSUMIR",
            [audit_number, group_number, username, description, return_type],
        )
        connection.commit()
        return {
            "description": str(description.getvalue() or ""),
            "returnType": str(return_type.getvalue() or ""),
        }
    finally:
        cursor.close()
