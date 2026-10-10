"""Busca de beneficiários via package Oracle."""

from typing import Any
import oracledb


def search_beneficiaries(connection: Any, name: str) -> list[dict[str, str]]:
    name = name.strip()
    if len(name) < 3:
        return []
    c = connection.cursor()
    out = c.var(oracledb.CURSOR)
    r = None
    try:
        c.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.PESQUISAR_BENEFICIARIOS", [name, out]
        )
        r = out.getvalue()
        return [{"id": str(a), "name": str(b).strip()} for a, b in r.fetchall()]
    finally:
        try:
            if r is not None:
                r.close()
        finally:
            c.close()
