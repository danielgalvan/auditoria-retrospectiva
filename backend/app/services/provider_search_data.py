"""Busca de prestadores para o autocomplete da listagem."""

from typing import Any


PROVIDER_SEARCH_SQL = """
    SELECT
        a.nr_sequencia AS nr_seq_prestador,
        a.nm_prestador
    FROM pls_prestador_pf_pj_v a
    WHERE a.cd_estabelecimento = :establishment
      AND UPPER(elimina_acentuacao(a.nm_prestador)) LIKE
          UPPER('%' || elimina_acentuacao(:name) || '%')
      AND a.ie_tipo_relacao <> 'F'
      AND a.ie_situacao = 'A'
      AND (a.dt_exclusao IS NULL OR a.dt_exclusao > SYSDATE)
    ORDER BY
        CASE
            WHEN UPPER(elimina_acentuacao(a.nm_prestador)) LIKE
                 UPPER(elimina_acentuacao(:name) || '%') THEN 0
            ELSE 1
        END,
        a.nm_prestador,
        a.nr_sequencia
    FETCH FIRST 10 ROWS ONLY
"""


def search_providers(connection: Any, name: str, establishment: int) -> list[dict[str, str]]:
    """Retorna no máximo dez prestadores compatíveis com o texto informado."""
    normalized_name = name.strip()
    if len(normalized_name) < 3:
        return []

    cursor = connection.cursor()
    try:
        cursor.execute(
            PROVIDER_SEARCH_SQL,
            {"name": normalized_name, "establishment": establishment},
        )
        return [
            {"id": str(nr_seq_prestador), "name": nm_prestador.strip()}
            for nr_seq_prestador, nm_prestador in cursor.fetchall()
        ]
    finally:
        cursor.close()
