"""Grupos responsáveis via package Oracle."""

from typing import Any
import oracledb


def get_responsible_groups(connection: Any, establishment: int) -> list[dict[str, Any]]:
    c = connection.cursor()
    out = c.var(oracledb.CURSOR)
    try:
        c.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_GRUPOS_RESPONSAVEIS",
            [establishment, out],
        )
        r = out.getvalue()
        return [{"id": a, "name": str(b).strip()} for a, b in r.fetchall()]
    finally:
        r.close()
        c.close()
