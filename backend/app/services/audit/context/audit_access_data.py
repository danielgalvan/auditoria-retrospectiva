"""Dados de acesso de uma análise retornados pela package Oracle."""

from typing import Any

import oracledb


def get_audit_access_data(connection: Any, audit_number: int) -> dict[str, Any]:
    """Obtém log, resumo por grupo e totais da análise pela package de consultas."""
    cursor = connection.cursor()
    access_log_cursor = None
    group_summary_cursor = None
    try:
        access_log_result = cursor.var(oracledb.CURSOR)
        group_summary_result = cursor.var(oracledb.CURSOR)
        total_analysis_result = cursor.var(oracledb.NUMBER)
        total_viewing_result = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_DADOS_ACESSO_ANALISE",
            [
                audit_number,
                access_log_result,
                group_summary_result,
                total_analysis_result,
                total_viewing_result,
            ],
        )
        access_log_cursor = access_log_result.getvalue()
        group_summary_cursor = group_summary_result.getvalue()
        log_rows = _map_rows(access_log_cursor)
        summary_rows = _map_rows(group_summary_cursor)

        return {
            "logByAuditor": [
                {
                    "minutes": _number(row.get("qt_tempo")),
                    "accessType": _text(row.get("ds_acesso")),
                    "person": _text(row.get("ds_pessoa")),
                    "startedAt": row.get("dt_inicio_acesso"),
                    "finishedAt": row.get("dt_fim_acesso"),
                    "groupSequence": row.get("nr_seq_grupo_auditor"),
                }
                for row in log_rows
            ],
            "summaryByGroup": [
                {
                    "orderSequence": row.get("nr_seq_ordem"),
                    "groupName": _text(row.get("ds_grupo")),
                    "viewingMinutes": _number(row.get("qt_tempo_visualizacao")),
                    "analysisMinutes": _number(row.get("qt_tempo_analise")),
                    "groupSequence": row.get("nr_seq_grupo_auditor"),
                }
                for row in summary_rows
            ],
            "totalAnalysisMinutes": _number(total_analysis_result.getvalue()),
            "totalViewingMinutes": _number(total_viewing_result.getvalue()),
        }
    finally:
        try:
            if access_log_cursor is not None:
                access_log_cursor.close()
        finally:
            try:
                if group_summary_cursor is not None:
                    group_summary_cursor.close()
            finally:
                cursor.close()


def _map_rows(cursor: Any) -> list[dict[str, Any]]:
    columns = [column[0].lower() for column in cursor.description]
    return [dict(zip(columns, row)) for row in cursor.fetchall()]


def _number(value: Any) -> float:
    try:
        return float(value or 0)
    except (TypeError, ValueError):
        return 0.0


def _text(value: Any) -> str:
    return str(value or "").strip()
