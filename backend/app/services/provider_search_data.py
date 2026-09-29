"""Busca de prestadores via package Oracle."""

from typing import Any
import oracledb


def search_providers(
    connection: Any, name: str, establishment: int
) -> list[dict[str, str]]:
    name = name.strip()
    if len(name) < 3:
        return []
    c = connection.cursor()
    out = c.var(oracledb.CURSOR)
    r = None
    try:
        c.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.PESQUISAR_PRESTADORES",
            [establishment, name, out],
        )
        r = out.getvalue()
        return [
            {
                "id": str(code).strip(),
                "code": str(code).strip(),
                "name": str(name).strip(),
            }
            for code, name in r.fetchall()
        ]
    finally:
        try:
            if r is not None:
                r.close()
        finally:
            c.close()
