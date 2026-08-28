"""Consulta das contas faturadas geradas para a análise."""

from typing import Any


BILLING_ITEMS_SQL = """
    SELECT DISTINCT
        item.nr_seq_conta AS nr_conta
    FROM w_pls_analise_item item
    WHERE item.nr_seq_analise = :nr_seq_analise
      AND item.nr_id_transacao = (
          SELECT MAX(item_atual.nr_id_transacao)
          FROM w_pls_analise_item item_atual
          WHERE item_atual.nr_seq_analise = :nr_seq_analise
            AND item_atual.ie_tipo_linha = 'C'
            AND item_atual.nr_seq_conta IS NOT NULL
      )
      AND item.ie_tipo_linha = 'C'
      AND item.nr_seq_conta IS NOT NULL
    ORDER BY item.nr_seq_conta
"""


def get_billing_items(connection: Any, nr_seq_analise: int) -> list[dict[str, str]]:
    cursor = connection.cursor()
    try:
        cursor.execute(BILLING_ITEMS_SQL, {"nr_seq_analise": nr_seq_analise})
        return [{"number": str(row[0])} for row in cursor.fetchall()]
    finally:
        cursor.close()
