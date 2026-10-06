"""Médicos habilitados para seleção no relatório de intercâmbio."""

from typing import Any

import oracledb


def get_interchange_report_doctors(connection: Any) -> list[dict[str, str]]:
    cursor = connection.cursor()
    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_INTERCAMBIO_MEDICOS", [result]
        )
        source = result.getvalue()
        return [
            {
                "code": str(code),
                "name": str(name).strip(),
                "status": str(status).strip(),
            }
            for name, code, status in source.fetchall()
            if name is not None and code is not None
        ]
    finally:
        if "source" in locals():
            source.close()
        cursor.close()
