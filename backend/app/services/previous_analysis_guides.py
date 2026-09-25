"""Consulta das guias anteriores via package Oracle."""

from datetime import datetime
from typing import Any
import oracledb


def get_previous_analysis_guides(
    connection: Any, nr_seq_analise: int, nr_seq_segurado: int
) -> list[dict[str, Any]]:
    c = connection.cursor()
    out = c.var(oracledb.CURSOR)
    r = None
    try:
        c.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_GUIAS_ANTERIORES",
            [nr_seq_analise, nr_seq_segurado, out],
        )
        r = out.getvalue()
        return [
            {
                "accountNumber": str(z[0]),
                "number": str(z[4] or z[0]),
                "provider": str(z[1] or "N/A"),
                "issuedDate": z[2].strftime("%d/%m/%Y") if z[2] else "N/A",
                "type": str(z[3] or "N/A"),
                "originalValue": z[6],
                "currentValue": z[7],
                "discountValue": z[8],
                "itemQuantity": z[9],
                "status": str(z[5]) if z[5] else "",
            }
            for z in r.fetchall()
        ]
    finally:
        try:
            if r is not None:
                r.close()
        finally:
            c.close()


def build_previous_guides_history(
    audit_number: int, username: str, guides: list[dict[str, Any]]
) -> dict[str, Any]:
    return {
        "auditNumber": audit_number,
        "generatedAt": datetime.now().strftime("%d/%m/%Y %H:%M"),
        "operator": "Operadora Central",
        "auditor": username,
        "status": "Guias anteriores",
        "guides": guides,
    }
