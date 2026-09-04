"""UFs de conselho disponíveis nas mensagens de auditoria."""

from typing import Any


AUDIT_MESSAGE_COUNCIL_UFS_SQL = """
    SELECT
        vl_dominio,
        SUBSTR(obter_valor_dominio(cd_dominio, vl_dominio), 1, 254)
    FROM valor_dominio
    WHERE cd_dominio = 50
      AND obter_se_apresenta_dominio(50, vl_dominio) = 'S'
    ORDER BY vl_dominio ASC
"""


def get_audit_message_council_ufs(connection: Any) -> list[dict[str, str]]:
    cursor = connection.cursor()
    try:
        cursor.execute(AUDIT_MESSAGE_COUNCIL_UFS_SQL)
        return [
            {"value": str(value).strip(), "label": str(label).strip()}
            for value, label in cursor.fetchall()
        ]
    finally:
        cursor.close()
