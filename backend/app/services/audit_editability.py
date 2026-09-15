"""Regra central de edição para auditorias técnicas."""

from typing import Any


AUDIT_EDITABILITY_SQL = """
    WITH grupos_tecnicos AS (
        SELECT nr_sequencia
          FROM pls_grupo_auditor
         WHERE nr_seq_classificacao = 10
    )
    , situacoes AS (
    SELECT CASE
        WHEN grupo.nr_seq_grupo IN (SELECT nr_sequencia FROM grupos_tecnicos)
          OR (
              grupo.nr_seq_grupo IS NULL
              AND NOT EXISTS (
                  SELECT 1
                    FROM pls_auditoria_conta_grupo pendente
                   WHERE pendente.nr_seq_analise = temp.nr_sequencia
                     AND pendente.dt_liberacao IS NULL
              )
          ) THEN temp.ds_status
        WHEN EXISTS (
            SELECT 1
              FROM pls_auditoria_conta_grupo tecnico
              INNER JOIN pls_grupo_auditor auditor_tecnico
                ON auditor_tecnico.nr_sequencia = tecnico.nr_seq_grupo
             WHERE tecnico.nr_seq_analise = temp.nr_sequencia
               AND auditor_tecnico.nr_seq_classificacao = 10
               AND tecnico.dt_liberacao IS NOT NULL
        ) THEN 'Auditoria técnica finalizada'
        ELSE 'Em etapa anterior à auditoria técnica'
    END AS ds_status,
    CASE
        WHEN grupo.nr_seq_grupo IN (SELECT nr_sequencia FROM grupos_tecnicos)
          OR (
              grupo.nr_seq_grupo IS NULL
              AND NOT EXISTS (
                  SELECT 1
                    FROM pls_auditoria_conta_grupo pendente
                   WHERE pendente.nr_seq_analise = temp.nr_sequencia
                     AND pendente.dt_liberacao IS NULL
              )
          ) THEN temp.ie_status
        WHEN EXISTS (
            SELECT 1
              FROM pls_auditoria_conta_grupo tecnico
              INNER JOIN pls_grupo_auditor auditor_tecnico
                ON auditor_tecnico.nr_sequencia = tecnico.nr_seq_grupo
             WHERE tecnico.nr_seq_analise = temp.nr_sequencia
               AND auditor_tecnico.nr_seq_classificacao = 10
               AND tecnico.dt_liberacao IS NOT NULL
        ) THEN 'AUDITORIA_TECNICA_FINALIZADA'
        ELSE 'ETAPA_ANTERIOR_AUDITORIA_TECNICA'
    END AS ie_status
      FROM pls_analise_conta_temp temp
      LEFT JOIN pls_auditoria_conta_grupo grupo
        ON grupo.nr_seq_analise = temp.nr_sequencia
       AND grupo.nr_seq_grupo = temp.nr_seq_grupo_auditor
     WHERE temp.nr_sequencia = :audit_number
       AND temp.nr_id_transacao = (
           SELECT MAX(atual.nr_id_transacao)
             FROM pls_analise_conta_temp atual
            WHERE atual.nr_sequencia = :audit_number
       )
    )
    SELECT ds_status, ie_status
      FROM situacoes
     ORDER BY CASE ie_status
         WHEN 'AUDITORIA_TECNICA_FINALIZADA' THEN 1
         WHEN 'ETAPA_ANTERIOR_AUDITORIA_TECNICA' THEN 2
         WHEN 'T' THEN 3
         ELSE 4
     END
     FETCH FIRST 1 ROW ONLY
"""

FINALIZED_AUDIT_STATUSES = {
    "ATENDIMENTO ENCERRADO",
    "AUDITORIA TÉCNICA FINALIZADA",
}
FINALIZED_AUDIT_STATUS_CODES = {
    "T",
    "L",
    "AUDITORIA_TECNICA_FINALIZADA",
    "ETAPA_ANTERIOR_AUDITORIA_TECNICA",
}


class AuditFinalizedError(ValueError):
    """Ação de escrita solicitada para uma auditoria já encerrada."""


def get_audit_editability(connection: Any, audit_number: int) -> dict[str, Any]:
    """Obtém o status mais recente da análise e informa se ela aceita alterações."""
    cursor = connection.cursor()
    try:
        cursor.execute(AUDIT_EDITABILITY_SQL, {"audit_number": audit_number})
        row = cursor.fetchone()
    finally:
        cursor.close()

    status = str(row[0] or "").strip() if row else ""
    status_code = str(row[1] or "").strip() if row and len(row) > 1 else ""
    return {
        "status": status,
        "statusCode": status_code,
        "readOnly": status_code.upper() in FINALIZED_AUDIT_STATUS_CODES or status.upper() in FINALIZED_AUDIT_STATUSES,
    }


def ensure_audit_editable(connection: Any, audit_number: int) -> None:
    """Impede gravações quando a análise geral já foi encerrada."""
    editability = get_audit_editability(connection, audit_number)
    if editability["readOnly"]:
        if editability["statusCode"] == "AUDITORIA_TECNICA_FINALIZADA":
            raise AuditFinalizedError("A auditoria técnica foi finalizada e não pode ser editada.")
        if editability["statusCode"] == "ETAPA_ANTERIOR_AUDITORIA_TECNICA":
            raise AuditFinalizedError("Esta auditoria ainda será revisada pela auditoria técnica e não pode ser editada.")
        if editability["statusCode"] == "L":
            raise AuditFinalizedError("Esta auditoria foi liberada para fechamento e não pode ser editada.")
        raise AuditFinalizedError("O atendimento foi encerrado e esta auditoria não pode ser editada.")
