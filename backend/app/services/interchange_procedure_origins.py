"""Lista as origens permitidas para procedimentos do relatório de intercâmbio."""

from typing import Any


INTERCHANGE_PROCEDURE_ORIGINS_SQL = """
    SELECT
        vl_dominio,
        ds_valor_dominio
    FROM valor_dominio
    WHERE cd_dominio = 30
      AND ie_situacao = 'A'
      AND vl_dominio IN ('1', '5', '4', '2', '3', '7', '8')
    ORDER BY ds_valor_dominio
"""


def get_interchange_procedure_origins(connection: Any) -> list[dict[str, str]]:
    cursor = connection.cursor()
    try:
        cursor.execute(INTERCHANGE_PROCEDURE_ORIGINS_SQL)
        return [
            {"value": str(value).strip(), "label": str(label).strip()}
            for value, label in cursor.fetchall()
        ]
    finally:
        cursor.close()
