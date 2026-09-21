"""Grupos responsáveis via package Oracle."""

from typing import Any
import oracledb


def get_responsible_groups(connection: Any, establishment: int) -> list[dict[str, Any]]:
    return _get_groups(
        connection,
        "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_GRUPOS_RESPONSAVEIS",
        establishment,
    )


def get_forwarding_groups(
    connection: Any, establishment: int, current_group: int
) -> list[dict[str, Any]]:
    """Retorna grupos habilitados para receber auditorias encaminhadas."""
    return _get_groups(
        connection,
        "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_GRUPOS_ENCAMINHAMENTO",
        establishment,
        current_group,
    )


def _get_groups(
    connection: Any, procedure_name: str, establishment: int, current_group: int | None = None
) -> list[dict[str, Any]]:
    c = connection.cursor()
    out = c.var(oracledb.CURSOR)
    r = None
    try:
        c.callproc(
            procedure_name,
            [*([establishment, current_group] if current_group is not None else [establishment]), out],
        )
        r = out.getvalue()
        return [{"id": a, "name": str(b).strip()} for a, b in r.fetchall()]
    finally:
        if r:
            r.close()
        c.close()
