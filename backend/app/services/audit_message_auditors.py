"""Pesquisa de médicos para as mensagens de auditoria."""

from typing import Any


AUDIT_MESSAGE_AUDITORS_SQL = """
    SELECT value, label, council_number, council_uf
    FROM (
        SELECT DISTINCT
            a.cd_pessoa_fisica AS value,
            SUBSTR(obter_nome_pf(a.cd_pessoa_fisica), 1, 60) AS label,
            SUBSTR(obter_dados_medico(a.cd_pessoa_fisica, 'CRM'), 1, 255) AS council_number,
            SUBSTR(obter_dados_medico(a.cd_pessoa_fisica, 'UFCRM'), 1, 255) AS council_uf
        FROM pessoa_fisica a
        JOIN medico b
          ON b.cd_pessoa_fisica = a.cd_pessoa_fisica
        WHERE b.ie_situacao = 'A'
          AND b.ie_corpo_clinico <> 'X'
          AND b.ie_corpo_assist <> 'X'
          AND (
              TO_CHAR(a.cd_pessoa_fisica) = :term
              OR UPPER(elimina_acentuacao(obter_nome_pf(a.cd_pessoa_fisica)))
                 LIKE '%' || UPPER(elimina_acentuacao(:term)) || '%'
          )
        ORDER BY label
    )
    WHERE ROWNUM <= 15
"""


def search_audit_message_auditors(connection: Any, term: str) -> list[dict[str, str]]:
    cursor = connection.cursor()
    try:
        cursor.execute(AUDIT_MESSAGE_AUDITORS_SQL, {"term": term.strip()})
        return [
            {
                "value": str(value).strip(),
                "label": str(label).strip(),
                "councilNumber": str(council_number).strip() if council_number is not None else "",
                "councilUf": str(council_uf).strip() if council_uf is not None else "",
            }
            for value, label, council_number, council_uf in cursor.fetchall()
        ]
    finally:
        cursor.close()
