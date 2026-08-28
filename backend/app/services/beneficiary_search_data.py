"""Busca de beneficiários para o autocomplete da listagem."""

from typing import Any


BENEFICIARY_SEARCH_SQL = """
    SELECT
        a.nr_sequencia AS nr_seq_segurado,
        SUBSTR(obter_nome_pf(c.cd_pessoa_fisica), 1, 60) AS nm_segurado
    FROM pessoa_fisica c
    JOIN pls_segurado a
        ON a.cd_pessoa_fisica = c.cd_pessoa_fisica
    WHERE UPPER(c.nm_pessoa_pesquisa) LIKE
          UPPER('%' || elimina_acentuacao(:name) || '%')
    ORDER BY
        CASE
            WHEN UPPER(c.nm_pessoa_pesquisa) LIKE
                 UPPER(elimina_acentuacao(:name) || '%') THEN 0
            ELSE 1
        END,
        nm_segurado,
        a.nr_sequencia
    FETCH FIRST 10 ROWS ONLY
"""


def search_beneficiaries(connection: Any, name: str) -> list[dict[str, str]]:
    """Retorna no máximo dez beneficiários compatíveis com o texto informado."""
    normalized_name = name.strip()
    if len(normalized_name) < 3:
        return []

    cursor = connection.cursor()
    try:
        cursor.execute(BENEFICIARY_SEARCH_SQL, {"name": normalized_name})
        return [
            {"id": str(nr_seq_segurado), "name": nm_segurado.strip()}
            for nr_seq_segurado, nm_segurado in cursor.fetchall()
        ]
    finally:
        cursor.close()
