"""Consulta das guias anteriores da análise, conforme a pesquisa do Tasy."""

from datetime import datetime
from typing import Any


PREVIOUS_ANALYSIS_GUIDES_SQL = """
    SELECT
        a.nr_sequencia AS nr_seq_conta,
        SUBSTR(pls_obter_dados_prestador(a.nr_seq_prestador_exec, 'N'), 1, 255) AS nm_prestador_exec,
        TRUNC(a.dt_atendimento_referencia) AS dt_atendimento_referencia,
        (
            SELECT SUBSTR(x.ds_valor_dominio, 1, 255)
            FROM valor_dominio_v x
            WHERE x.cd_dominio = 1746
              AND x.vl_dominio = a.ie_tipo_guia
        ) AS ie_tipo_conta,
        SUBSTR(pls_obter_dados_prestador(b.nr_seq_prestador, 'N'), 1, 255) AS nm_prest_atend,
        a.cd_guia,
        a.cd_guia_referencia,
        a.nr_seq_analise,
        b.nr_sequencia AS nr_seq_protocolo,
        SUBSTR(obter_valor_dominio(3783, analise.ie_status), 1, 255) AS situacao
    FROM pls_conta a
    JOIN pls_protocolo_conta b
      ON a.nr_seq_protocolo = b.nr_sequencia
    LEFT JOIN pls_analise_conta analise
      ON analise.nr_sequencia = a.nr_seq_analise
    WHERE a.nr_seq_segurado = :nr_seq_segurado
      AND TRUNC(a.dt_atendimento_referencia, 'MONTH') = TRUNC(
          TO_DATE(:dt_referencia, 'DD/MM/YYYY'),
          'MONTH'
      )
      AND (a.nr_seq_analise <> :nr_seq_analise OR a.nr_seq_analise IS NULL)
    ORDER BY a.nr_sequencia
"""


def get_previous_analysis_guides(
    connection: Any,
    nr_seq_analise: int,
    nr_seq_segurado: int,
    dt_referencia: str,
) -> list[dict[str, Any]]:
    """Busca somente os campos retornados pela primeira consulta do Tasy."""
    cursor = connection.cursor()
    try:
        cursor.execute(
            PREVIOUS_ANALYSIS_GUIDES_SQL,
            {
                "nr_seq_analise": nr_seq_analise,
                "nr_seq_segurado": nr_seq_segurado,
                "dt_referencia": dt_referencia,
            },
        )
        return [
            {
                "accountNumber": str(row[0]),
                "number": str(row[5] or row[0]),
                "provider": str(row[1] or "N/A"),
                "issuedDate": row[2].strftime("%d/%m/%Y") if row[2] else "N/A",
                "type": str(row[3] or "N/A"),
                "originalValue": None,
                "currentValue": None,
                "discountValue": None,
                "itemQuantity": None,
                "status": str(row[9]) if row[9] else "",
            }
            for row in cursor.fetchall()
        ]
    finally:
        cursor.close()


def build_previous_guides_history(audit_number: int, username: str, guides: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "auditNumber": audit_number,
        "generatedAt": datetime.now().strftime("%d/%m/%Y %H:%M"),
        "operator": "Operadora Central",
        "auditor": username,
        "status": "Guias anteriores",
        "guides": guides,
    }
