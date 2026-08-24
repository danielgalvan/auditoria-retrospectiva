"""Consulta do lote de faturamento vinculado à análise."""

from typing import Any


BILLING_BATCH_DATA_SQL = """
    SELECT
        temp.nr_seq_lote_protocolo AS numero_lote,
        temp.nm_prestador_f AS prestador,
        (
            SELECT MAX(item.nr_seq_requisicao)
                   KEEP (DENSE_RANK LAST ORDER BY item.nr_id_transacao)
            FROM w_pls_analise_item item
            WHERE item.nr_seq_analise = :nr_seq_analise
        ) AS nr_seq_requisicao
    FROM pls_analise_conta_temp temp
    WHERE temp.nr_sequencia = :nr_seq_analise
      AND temp.nr_id_transacao = (
          SELECT MAX(atual.nr_id_transacao)
          FROM pls_analise_conta_temp atual
          WHERE atual.nr_sequencia = temp.nr_sequencia
      )
"""


def get_billing_batch_data(connection: Any, nr_seq_analise: int) -> dict[str, str] | None:
    """Obtém o número técnico do lote/protocolo diretamente do Oracle."""
    cursor = connection.cursor()

    try:
        cursor.execute(BILLING_BATCH_DATA_SQL, {"nr_seq_analise": nr_seq_analise})
        row = cursor.fetchone()

        if row is None:
            return None

        return {
            "batchNumber": str(row[0]) if row[0] is not None else "—",
            "provider": str(row[1] or "").strip() or "—",
            "authorization": str(row[2]) if row[2] is not None else "N/A",
        }
    finally:
        cursor.close()
