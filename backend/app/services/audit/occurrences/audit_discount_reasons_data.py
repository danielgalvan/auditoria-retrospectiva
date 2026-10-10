"""Catálogo de motivos e pareceres disponíveis para a aplicação de glosa."""

from typing import Any

import oracledb


def get_audit_discount_reasons(
    connection: Any,
    establishment: int,
    account_type: str = "L",
    motive_type: str = "N",
) -> list[dict[str, str]]:
    """Lista o catálogo Tasy com o parecer padrão associado a cada motivo."""
    cursor = connection.cursor()
    result = cursor.var(oracledb.CURSOR)
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_GLOSAS_PCK.OBTER_MOTIVOS_GLOSA",
            [establishment, account_type, motive_type, result],
        )
        source = result.getvalue()
        return [
            {
                "id": str(row[0]),
                "description": str(row[1] or "").strip(),
                "opinion": str(row[2] or "").strip(),
                "requiresOpinion": len(row) > 3 and row[3] == "S",
            }
            for row in source.fetchall()
        ]
    finally:
        if "source" in locals():
            source.close()
        cursor.close()
