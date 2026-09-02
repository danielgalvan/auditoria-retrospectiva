"""Médicos auditores disponíveis no relatório de intercâmbio."""

from typing import Any


INTERCHANGE_REPORT_DOCTORS_SQL = """
    SELECT ds, cd, ie_situacao
    FROM (
        SELECT
            SUBSTR(obter_nome_usuario(nm_usuario_exec), 1, 80) AS ds,
            nr_sequencia AS cd,
            ie_situacao,
            ROW_NUMBER() OVER (
                PARTITION BY nm_usuario_exec
                ORDER BY nr_sequencia
            ) AS rn
        FROM pls_membro_grupo_aud
        WHERE ie_auditor_ptu = 'S'
    )
    WHERE rn = 1
    ORDER BY ds
"""


def get_interchange_report_doctors(connection: Any) -> list[dict[str, str]]:
    cursor = connection.cursor()
    try:
        cursor.execute(INTERCHANGE_REPORT_DOCTORS_SQL)
        return [
            {
                "code": str(code),
                "name": str(name).strip(),
                "status": str(status).strip(),
            }
            for name, code, status in cursor.fetchall()
            if name is not None and code is not None
        ]
    finally:
        cursor.close()
