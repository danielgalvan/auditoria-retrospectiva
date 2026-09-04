"""Tipos de auditor disponíveis nas mensagens de auditoria."""

from typing import Any


AUDIT_MESSAGE_AUDITOR_TYPES_SQL = """
    SELECT
        vl_dominio,
        SUBSTR(ds_valor_dominio, 1, 255)
    FROM valor_dominio
    WHERE cd_dominio = 18108
      AND ie_situacao = 'A'
    ORDER BY ds_valor_dominio
"""


def get_audit_message_auditor_types(connection: Any) -> list[dict[str, str]]:
    cursor = connection.cursor()
    try:
        cursor.execute(AUDIT_MESSAGE_AUDITOR_TYPES_SQL)
        return [
            {"value": str(value).strip(), "label": str(label).strip()}
            for value, label in cursor.fetchall()
        ]
    finally:
        cursor.close()
