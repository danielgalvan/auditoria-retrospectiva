"""Consulta dos dados técnicos de uma auditoria."""

from datetime import datetime
from decimal import Decimal
from typing import Any
import oracledb


def format_currency(value: Any) -> str:
    amount = Decimal(str(value or 0))
    return f"R$ {amount:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


def format_date(value: datetime | None) -> str:
    return value.strftime("%d/%m/%Y") if value else "—"


def get_audit_technical_data(
    connection: Any, nr_seq_analise: int, nr_id_transacao: int
) -> dict[str, Any] | None:
    """Obtém o cabeçalho técnico pela package de consultas do Oracle."""
    cursor = connection.cursor()

    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_CONTEXTO_TECNICO",
            [nr_seq_analise, nr_id_transacao, result],
        )
        result_cursor = result.getvalue()
        row = result_cursor.fetchone()
        result_cursor.close()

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
