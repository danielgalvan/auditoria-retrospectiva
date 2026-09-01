"""Consulta das guias anteriores da análise, conforme a pesquisa do Tasy."""

from datetime import datetime
from typing import Any


PREVIOUS_ANALYSIS_GUIDES_SQL = """
    WITH guias AS (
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
            a.cd_guia,
            SUBSTR(obter_valor_dominio(3783, analise.ie_status), 1, 255) AS situacao
        FROM pls_conta a
        JOIN pls_protocolo_conta b
          ON a.nr_seq_protocolo = b.nr_sequencia
        LEFT JOIN pls_analise_conta analise
          ON analise.nr_sequencia = a.nr_seq_analise
        WHERE a.nr_seq_segurado = :nr_seq_segurado
          AND (a.nr_seq_analise <> :nr_seq_analise OR a.nr_seq_analise IS NULL)
    ),
    totais AS (
        SELECT
            item.nr_seq_conta,
            COUNT(*) AS qtd_itens,
            SUM(item.vl_original) AS vl_original,
            SUM(item.vl_vigente) AS vl_vigente
        FROM (
            SELECT
                proc.nr_seq_conta,
                proc.vl_procedimento_imp AS vl_original,
                proc.vl_liberado AS vl_vigente
            FROM pls_conta_proc proc
            JOIN guias guia
              ON guia.nr_seq_conta = proc.nr_seq_conta

            UNION ALL

            SELECT
                mat.nr_seq_conta,
                mat.vl_material_imp AS vl_original,
                mat.vl_liberado AS vl_vigente
            FROM pls_conta_mat mat
            JOIN guias guia
              ON guia.nr_seq_conta = mat.nr_seq_conta
        ) item
        GROUP BY item.nr_seq_conta
    )
    SELECT
        guia.nr_seq_conta,
        guia.nm_prestador_exec,
        guia.dt_atendimento_referencia,
        guia.ie_tipo_conta,
        guia.cd_guia,
        guia.situacao,
        NVL(total.vl_original, 0) AS vl_original,
        NVL(total.vl_vigente, 0) AS vl_vigente,
        NVL(total.vl_original, 0) - NVL(total.vl_vigente, 0) AS vl_glosado,
        NVL(total.qtd_itens, 0) AS qtd_itens
    FROM guias guia
    LEFT JOIN totais total
      ON total.nr_seq_conta = guia.nr_seq_conta
    ORDER BY guia.nr_seq_conta
"""


def get_previous_analysis_guides(
    connection: Any,
    nr_seq_analise: int,
    nr_seq_segurado: int,
) -> list[dict[str, Any]]:
    """Busca guias anteriores e seus totais de procedimentos e materiais."""
    cursor = connection.cursor()
    try:
        cursor.execute(
            PREVIOUS_ANALYSIS_GUIDES_SQL,
            {
                "nr_seq_analise": nr_seq_analise,
                "nr_seq_segurado": nr_seq_segurado,
            },
        )
        return [
            {
                "accountNumber": str(row[0]),
                "number": str(row[4] or row[0]),
                "provider": str(row[1] or "N/A"),
                "issuedDate": row[2].strftime("%d/%m/%Y") if row[2] else "N/A",
                "type": str(row[3] or "N/A"),
                "originalValue": row[6],
                "currentValue": row[7],
                "discountValue": row[8],
                "itemQuantity": row[9],
                "status": str(row[5]) if row[5] else "",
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
