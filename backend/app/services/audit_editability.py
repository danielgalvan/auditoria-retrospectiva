"""Regra central de edição para auditorias técnicas."""

from typing import Any


AUDIT_EDITABILITY_SQL = """
    SELECT CASE
        WHEN EXISTS (
            SELECT 1
              FROM pls_auditoria_conta_grupo grupo_tecnico
              INNER JOIN pls_grupo_auditor auditor_tecnico
                ON auditor_tecnico.nr_sequencia = grupo_tecnico.nr_seq_grupo
             WHERE grupo_tecnico.nr_seq_analise = temp.nr_sequencia
               AND auditor_tecnico.nr_seq_classificacao = 10
               AND grupo_tecnico.dt_liberacao IS NOT NULL
        ) THEN 'Auditoria técnica finalizada'
        ELSE temp.ds_status
    END AS ds_status,
    CASE
        WHEN EXISTS (
            SELECT 1
              FROM pls_auditoria_conta_grupo grupo_tecnico
              INNER JOIN pls_grupo_auditor auditor_tecnico
                ON auditor_tecnico.nr_sequencia = grupo_tecnico.nr_seq_grupo
             WHERE grupo_tecnico.nr_seq_analise = temp.nr_sequencia
               AND auditor_tecnico.nr_seq_classificacao = 10
               AND grupo_tecnico.dt_liberacao IS NOT NULL
        ) THEN 'AUDITORIA_TECNICA_FINALIZADA'
        ELSE temp.ie_status
    END AS ie_status
      FROM pls_analise_conta_temp temp
     WHERE temp.nr_sequencia = :audit_number
       AND temp.nr_id_transacao = (
           SELECT MAX(atual.nr_id_transacao)
             FROM pls_analise_conta_temp atual
            WHERE atual.nr_sequencia = :audit_number
       )
"""

FINALIZED_AUDIT_STATUSES = {
    "ATENDIMENTO ENCERRADO",
    "AUDITORIA TÉCNICA FINALIZADA",
}
FINALIZED_AUDIT_STATUS_CODES = {"T", "AUDITORIA_TECNICA_FINALIZADA"}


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
        raise AuditFinalizedError("O atendimento foi encerrado e esta auditoria não pode ser editada.")
