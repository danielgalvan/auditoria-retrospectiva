"""Pesquisa procedimentos por origem para o relatório de intercâmbio."""

from typing import Any
import oracledb


def search_interchange_procedures(
    connection: Any, ie_origem_proced: str, term: str
) -> list[dict[str, str]]:
    cursor = connection.cursor()
    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.PESQUISAR_INTERCAMBIO_PROCEDIMENTOS",
            [ie_origem_proced, term.strip(), result],
        )
        source = result.getvalue()
        return [
            {"code": str(code).strip(), "description": str(description).strip()}
            for code, description in source.fetchall()
        ]
    finally:
        if "source" in locals():
            source.close()
        cursor.close()
