"""Consulta os grupos responsáveis disponíveis para o estabelecimento."""

from typing import Any


RESPONSIBLE_GROUPS_SQL = """
    SELECT
        a.nr_sequencia AS id,
        a.nm_grupo_auditor AS name
    FROM pls_grupo_auditor a
    WHERE a.ie_situacao = 'A'
      AND a.cd_estabelecimento = :cd_estabelecimento
      AND a.nr_seq_classificacao = 10
    ORDER BY a.nm_grupo_auditor
"""


def get_responsible_groups(connection: Any, establishment: int) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    try:
        cursor.execute(RESPONSIBLE_GROUPS_SQL, {"cd_estabelecimento": establishment})
        return [{"id": row[0], "name": str(row[1]).strip()} for row in cursor.fetchall()]
    finally:
        cursor.close()
