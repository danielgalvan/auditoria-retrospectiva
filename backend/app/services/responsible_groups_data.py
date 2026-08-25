"""Consulta os grupos responsáveis disponíveis para o estabelecimento."""

from typing import Any


RESPONSIBLE_GROUPS_SQL = """
    SELECT
        a.nr_sequencia AS id,
        a.nm_grupo_auditor AS name
    FROM pls_grupo_auditor a,
         pls_classif_grupo_auditor b
    WHERE a.ie_situacao = 'A'
      AND a.cd_estabelecimento = :cd_estabelecimento
      AND b.nr_sequencia(+) = a.nr_seq_classificacao
      AND NVL(b.ie_encaminhar_grupo, 'S') = 'S'
      AND (
          NVL(a.ie_tipo_grupo, 'A') = 'A'
          OR NVL(a.ie_tipo_grupo, 'AC') = 'AC'
      )
    ORDER BY a.nm_grupo_auditor
"""


def get_responsible_groups(connection: Any, establishment: int) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    try:
        cursor.execute(RESPONSIBLE_GROUPS_SQL, {"cd_estabelecimento": establishment})
        return [{"id": row[0], "name": str(row[1]).strip()} for row in cursor.fetchall()]
    finally:
        cursor.close()
