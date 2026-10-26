"""Contexto de tempos da análise exibido na tela de dados da auditoria."""

from typing import Any

import oracledb

from app.database.oracle_cursor import cursor_row


def get_audit_analysis_timing(
    connection: Any, nr_seq_analise: int
) -> dict[str, str] | None:
    """Obtém grupo atual e tempos por meio da package de consultas Oracle."""
    cursor = connection.cursor()
    result_cursor = None
    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_TEMPOS_ANALISE",
            [nr_seq_analise, result],
        )
        result_cursor = result.getvalue()
        data = cursor_row(result_cursor)
        if data is None:
            return None

        return {
            "currentGroup": str(data.get("nm_grupo_atual") or "").strip(),
            "groupAnalysisTime": str(data.get("qt_horas_analise") or "").strip(),
            "auditorAnalysisTime": str(data.get("qt_horas_auditor") or "").strip(),
            "totalAnalysisTime": str(data.get("qt_tempo") or "").strip(),
        }
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()
