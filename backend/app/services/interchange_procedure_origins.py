"""Origens disponíveis para os procedimentos do relatório de intercâmbio."""

from typing import Any
import oracledb


def get_interchange_procedure_origins(connection: Any) -> list[dict[str, str]]:
    cursor = connection.cursor()
    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_INTERCAMBIO_ORIGENS", [result]
        )
        source = result.getvalue()
        return [
            {"value": str(value).strip(), "label": str(label).strip()}
            for value, label in source.fetchall()
        ]
    finally:
        if "source" in locals():
            source.close()
        cursor.close()
