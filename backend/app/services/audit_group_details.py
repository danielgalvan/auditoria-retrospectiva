"""Consulta os registros de grupos e encaminhamentos de uma análise."""

from typing import Any


def get_audit_group_details(connection: Any, audit_number: int) -> list[dict[str, Any]]:
    """Retorna os tempos e encaminhamentos registrados para os grupos da análise."""
    cursor = connection.cursor()
    try:
        cursor.execute(
            """
            SELECT
                a.nr_sequencia AS nr_sequencia,
                a.nr_seq_ordem AS nr_seq_ordem,
                a.dt_liberacao AS dt_liberacao,
                a.nr_seq_grupo AS nr_seq_grupo,
                SUBSTR(pls_obter_nome_grupo_auditor(a.nr_seq_grupo), 1, 255) AS nm_grupo,
                SUBSTR(obter_nome_usuario(a.nm_auditor_atual), 1, 255) AS ds_auditor_atual,
                a.ds_observacao AS ds_observacao,
                SUBSTR(pls_obter_tempo_analise(a.nr_sequencia), 1, 255) AS qt_horas_analise,
                SUBSTR(
                    CASE
                        WHEN a.dt_inicio_auditor IS NULL THEN ''
                        ELSE formatar_hora(
                            NULL,
                            NVL(a.dt_liberacao, SYSDATE) - a.dt_inicio_auditor
                        )
                    END,
                    1,
                    255
                ) AS qt_horas_auditor,
                SUBSTR(
                    obter_nome_usuario(
                        pls_obter_auditor_grupo(a.nr_seq_grupo_membro, 'A')
                    ),
                    1,
                    80
                ) AS nm_usuario_enc,
                SUBSTR(
                    pls_obter_auditor_grupo(a.nr_seq_grupo_membro, 'G'),
                    1,
                    255
                ) AS nm_grupo_enc,
                a.dt_encaminhamento AS dt_encaminhamento,
                SUBSTR(a.ds_obs_encaminhamento, 1, 255) AS ds_obs_encaminhamento_grid,
                SUBSTR(
                    obter_valor_dominio(6056, a.ie_origem_finalizacao),
                    1,
                    255
                ) AS ds_origem_finalizacao
            FROM pls_auditoria_conta_grupo a
            WHERE a.nr_seq_analise = :audit_number
            ORDER BY a.nr_sequencia
            """,
            {"audit_number": audit_number},
        )
        columns = [column[0].lower() for column in cursor.description]
        rows = [dict(zip(columns, row)) for row in cursor.fetchall()]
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
        cursor.close()
