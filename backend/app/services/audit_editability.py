"""Regra central de edição para auditorias técnicas."""

from typing import Any


AUDIT_EDITABILITY_SQL = """
    SELECT ds_status
      FROM pls_analise_conta_temp
     WHERE nr_sequencia = :audit_number
       AND nr_id_transacao = (
           SELECT MAX(atual.nr_id_transacao)
             FROM pls_analise_conta_temp atual
            WHERE atual.nr_sequencia = :audit_number
       )
"""

FINALIZED_AUDIT_STATUSES = {
    "ATENDIMENTO ENCERRADO",
    "AUDITORIA TÉCNICA FINALIZADA",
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
    return {
        "status": status,
        "readOnly": status.upper() in FINALIZED_AUDIT_STATUSES,
    }


def ensure_audit_editable(connection: Any, audit_number: int) -> None:
    """Impede gravações quando a análise geral já foi encerrada."""
    if get_audit_editability(connection, audit_number)["readOnly"]:
        raise AuditFinalizedError("Essa auditoria foi finalizada e não pode ser editada.")
