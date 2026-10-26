"""Consulta dos dados técnicos de uma auditoria."""

from typing import Any
import oracledb

from app.database.oracle_cursor import cursor_row
from app.services.audit.listing.audit_list_formatting import (
    format_audit_currency,
    format_audit_date,
)


def get_audit_technical_data(
    connection: Any, nr_seq_analise: int, nr_id_transacao: int
) -> dict[str, Any] | None:
    """Obtém o cabeçalho técnico pela package de consultas do Oracle."""
    cursor = connection.cursor()
    result_cursor = None

    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_CONTEXTO_TECNICO",
            [nr_seq_analise, nr_id_transacao, result],
        )
        result_cursor = result.getvalue()
        data = cursor_row(result_cursor)
        if data is None:
            return None

        return {
            "auditNumber": data["nr_sequencia"],
            "status": data["ds_status"],
            "periodStart": format_audit_date(data["dt_analise"]),
            "periodEnd": format_audit_date(data["dt_prazo_analise"]),
            "amountPresented": format_audit_currency(data["vl_apresentado"]),
            "amountCalculated": format_audit_currency(data["vl_calculado"]),
            "amountDiscounted": format_audit_currency(data["vl_glosa"]),
            "amountReleased": format_audit_currency(data["vl_liberado"]),
            "auditor": str(data["auditor"] or data["nm_usuario"] or "").strip(),
        }
    finally:
        try:
            if result_cursor is not None:
                result_cursor.close()
        finally:
            cursor.close()
