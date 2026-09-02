"""Pesquisa procedimentos por origem para o relatório de intercâmbio."""

from typing import Any


INTERCHANGE_PROCEDURES_SQL = """
    SELECT
        cd_procedimento,
        ds_procedimento
    FROM procedimento
    WHERE ie_origem_proced = :ie_origem_proced
      AND ie_situacao = 'A'
      AND (
          UPPER(ds_procedimento) LIKE '%' || UPPER(:term) || '%'
          OR UPPER(cd_procedimento) LIKE '%' || UPPER(:term) || '%'
      )
    ORDER BY ds_procedimento, cd_procedimento
    FETCH FIRST 20 ROWS ONLY
"""


def search_interchange_procedures(
    connection: Any, ie_origem_proced: str, term: str
) -> list[dict[str, str]]:
    cursor = connection.cursor()
    try:
        cursor.execute(
            INTERCHANGE_PROCEDURES_SQL,
            {"ie_origem_proced": ie_origem_proced, "term": term.strip()},
        )
        return [
            {"code": str(code).strip(), "description": str(description).strip()}
            for code, description in cursor.fetchall()
        ]
    finally:
        cursor.close()
