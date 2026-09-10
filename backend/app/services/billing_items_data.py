"""Ativação e consulta das contas faturadas geradas pelo Tasy."""

from typing import Any


BILLING_ITEMS_SQL = """
    SELECT DISTINCT
        item.nr_seq_conta AS nr_conta,
        item.nr_seq_guia AS nr_seq_guia,
        item.nr_seq_protocolo AS nr_seq_protocolo,
        item.nr_seq_lote_fat AS nr_seq_lote_faturamento,
        item.ds_tipo_guia,
        item.nm_prestador_exec,
        item.nr_seq_prestador_exec,
        conta.ie_status AS ie_status_conta,
        pls_obter_totais_analise(
            item.nr_seq_analise,
            item.nr_id_transacao,
            item.nr_seq_conta,
            'VL_AP'
        ) AS vl_original,
        pls_obter_totais_analise(
            item.nr_seq_analise,
            item.nr_id_transacao,
            item.nr_seq_conta,
            'VL_CL'
        ) AS vl_vigente,
        pls_obter_totais_analise(
            item.nr_seq_analise,
            item.nr_id_transacao,
            item.nr_seq_conta,
            'VL_GL'
        ) AS vl_glosado
    FROM w_pls_analise_item item
    INNER JOIN pls_conta conta
        ON conta.nr_sequencia = item.nr_seq_conta
       AND conta.nr_seq_analise = item.nr_seq_analise
    WHERE item.nr_seq_analise = :nr_seq_analise
      AND item.nr_id_transacao = :nr_id_transacao
      AND item.ie_tipo_linha = 'C'
      AND item.nr_seq_conta IS NOT NULL
    ORDER BY item.nr_seq_conta
"""


def activate_billing_items(connection: Any, nr_seq_analise: int, username: str) -> int:
    """Gera os itens W do Tasy e devolve a transação criada para a análise."""
    cursor = connection.cursor()
    try:
        transaction_id = cursor.var(int)
        transaction_id.setvalue(0, 0)
        cursor.callproc(
            "pls_atualiza_tela_analise_cta",
            [
                nr_seq_analise,
                4,
                None,
                "N",
                "N",
                "S",
                username,
                "N",
                "N",
                transaction_id,
                "S",
                None,
            ],
        )
        return int(transaction_id.getvalue())
    finally:
        cursor.close()


def get_billing_items(
    connection: Any, nr_seq_analise: int, nr_id_transacao: int
) -> list[dict[str, str]]:
    cursor = connection.cursor()
    try:
        cursor.execute(
            BILLING_ITEMS_SQL,
            {
                "nr_seq_analise": nr_seq_analise,
                "nr_id_transacao": nr_id_transacao,
            },
        )
        return [
            {
                "number": str(row[0]),
                "guideNumber": str(row[1]) if row[1] is not None else "",
                "protocolNumber": str(row[2]) if row[2] is not None else "",
                "batch": str(row[3]) if row[3] is not None else "",
                "type": row[4] or "",
                "provider": row[5] or "",
                "providerId": str(row[6]) if row[6] is not None else "",
                "status": row[7] or "",
                "originalValue": row[8],
                "currentValue": row[9],
                "auditedValue": row[10],
            }
            for row in cursor.fetchall()
        ]
    finally:
        cursor.close()
