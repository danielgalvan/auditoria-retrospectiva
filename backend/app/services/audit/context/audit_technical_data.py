"""Consulta dos dados técnicos de uma auditoria."""

from typing import Any
import oracledb

from app.services.audit.listing.audit_list_formatting import (
    format_audit_currency,
    format_audit_date,
)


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
            "periodStart": format_audit_date(result["dt_analise"]),
            "periodEnd": format_audit_date(result["dt_prazo_analise"]),
            "amountPresented": format_audit_currency(result["vl_apresentado"]),
            "amountCalculated": format_audit_currency(result["vl_calculado"]),
            "amountDiscounted": format_audit_currency(result["vl_glosa"]),
            "amountReleased": format_audit_currency(result["vl_liberado"]),
            "auditor": str(result["auditor"] or result["nm_usuario"] or "").strip(),
        }
    finally:
        cursor.close()
