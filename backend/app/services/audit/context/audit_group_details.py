"""Consulta os registros de grupos e encaminhamentos de uma análise."""

from typing import Any

import oracledb


def get_audit_group_details(connection: Any, audit_number: int) -> list[dict[str, Any]]:
    """Retorna os tempos e encaminhamentos registrados para os grupos da análise."""
    cursor = connection.cursor()
    result_cursor = None
    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_DETALHES_GRUPOS_ANALISE",
            [audit_number, result],
        )
        result_cursor = result.getvalue()
        columns = [column[0].lower() for column in result_cursor.description]
        rows = [dict(zip(columns, row)) for row in result_cursor.fetchall()]
        return [
            {
                "sequence": row.get("nr_sequencia"),
                "orderSequence": row.get("nr_seq_ordem"),
                "releaseDate": row.get("dt_liberacao"),
                "groupSequence": row.get("nr_seq_grupo"),
                "groupName": row.get("nm_grupo"),
                "currentAuditor": row.get("ds_auditor_atual"),
                "observation": row.get("ds_observacao"),
                "analysisTime": row.get("qt_horas_analise"),
                "auditorTime": row.get("qt_horas_auditor"),
                "forwardedBy": row.get("nm_usuario_enc"),
                "forwardedToGroup": row.get("nm_grupo_enc"),
                "forwardedAt": row.get("dt_encaminhamento"),
                "forwardingObservation": row.get("ds_obs_encaminhamento_grid"),
                "actionOrigin": row.get("ds_origem_finalizacao"),
            }
            for row in rows
        ]
    finally:
        try:
            if result_cursor is not None:
                result_cursor.close()
        finally:
            cursor.close()
