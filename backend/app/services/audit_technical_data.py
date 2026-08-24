"""Consulta dos dados técnicos de uma auditoria."""

from datetime import datetime
from decimal import Decimal
from typing import Any


AUDIT_TECHNICAL_DATA_SQL = """
    SELECT
        temp.nr_sequencia,
        temp.ds_status,
        temp.dt_analise,
        temp.dt_prazo_analise,
        (
            SELECT SUM(item.vl_apresentado)
            FROM w_pls_analise_item item
            WHERE item.nr_seq_analise = temp.nr_sequencia
              AND item.nr_id_transacao = (
                  SELECT MAX(atual_item.nr_id_transacao)
                  FROM w_pls_analise_item atual_item
                  WHERE atual_item.nr_seq_analise = item.nr_seq_analise
              )
        ) AS vl_apresentado,
        (
            SELECT SUM(item.vl_calculado)
            FROM w_pls_analise_item item
            WHERE item.nr_seq_analise = temp.nr_sequencia
              AND item.nr_id_transacao = (
                  SELECT MAX(atual_item.nr_id_transacao)
                  FROM w_pls_analise_item atual_item
                  WHERE atual_item.nr_seq_analise = item.nr_seq_analise
              )
        ) AS vl_calculado,
        (
            SELECT SUM(item.vl_glosa)
            FROM w_pls_analise_item item
            WHERE item.nr_seq_analise = temp.nr_sequencia
              AND item.nr_id_transacao = (
                  SELECT MAX(atual_item.nr_id_transacao)
                  FROM w_pls_analise_item atual_item
                  WHERE atual_item.nr_seq_analise = item.nr_seq_analise
              )
        ) AS vl_glosa,
        temp.vl_liberado,
        conta.nm_usuario,
        obter_desc_usuario(conta.nm_usuario) AS auditor
    FROM pls_analise_conta_temp temp
    LEFT JOIN pls_analise_conta conta
        ON conta.nr_sequencia = temp.nr_sequencia
    WHERE temp.nr_sequencia = :nr_seq_analise
      AND temp.nr_id_transacao = (
          SELECT MAX(atual.nr_id_transacao)
          FROM pls_analise_conta_temp atual
          WHERE atual.nr_sequencia = temp.nr_sequencia
      )
"""


def format_currency(value: Any) -> str:
    amount = Decimal(str(value or 0))
    return f"R$ {amount:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


def format_date(value: datetime | None) -> str:
    return value.strftime("%d/%m/%Y") if value else "—"


def get_audit_technical_data(connection: Any, nr_seq_analise: int) -> dict[str, Any] | None:
    """Obtém o cabeçalho técnico diretamente do Oracle, sem mock."""
    cursor = connection.cursor()

    try:
        cursor.execute(AUDIT_TECHNICAL_DATA_SQL, {"nr_seq_analise": nr_seq_analise})
        row = cursor.fetchone()

        if row is None:
            return None

        columns = [column[0].lower() for column in cursor.description]
        result = dict(zip(columns, row))
        return {
            "auditNumber": result["nr_sequencia"],
            "status": result["ds_status"],
            "periodStart": format_date(result["dt_analise"]),
            "periodEnd": format_date(result["dt_prazo_analise"]),
            "amountPresented": format_currency(result["vl_apresentado"]),
            "amountCalculated": format_currency(result["vl_calculado"]),
            "amountDiscounted": format_currency(result["vl_glosa"]),
            "amountReleased": format_currency(result["vl_liberado"]),
            "auditor": str(result["auditor"] or result["nm_usuario"] or "").strip(),
        }
    finally:
        cursor.close()
