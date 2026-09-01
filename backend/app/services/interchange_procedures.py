"""Pesquisa procedimentos para o detalhe do relatório de intercâmbio."""

from typing import Any


INTERCHANGE_PROCEDURES_SQL = """
    SELECT
        a.cd_procedimento,
        a.ds_procedimento
    FROM procedimento a
    WHERE a.ie_origem_proced = :ie_origem_proced
      AND a.ie_situacao = 'A'
      AND (
          UPPER(a.ds_procedimento) LIKE '%' || UPPER(:term) || '%'
          OR UPPER(a.cd_procedimento) LIKE '%' || UPPER(:term) || '%'
      )
    ORDER BY a.ds_procedimento, a.cd_procedimento
    FETCH FIRST 20 ROWS ONLY
"""


def search_interchange_procedures(
    connection: Any,
    ie_origem_proced: str,
    term: str,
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
