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
    END AS ie_status,
    grupo.nr_seq_grupo AS nr_seq_grupo,
    grupo.nm_auditor_atual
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
    SELECT ds_status,
           ie_status,
           nr_seq_grupo,
           nm_auditor_atual,
           CASE
               WHEN nr_seq_grupo IS NOT NULL
                AND EXISTS (
                    SELECT 1
                      FROM pls_membro_grupo_aud membro
                     WHERE membro.nr_seq_grupo = situacoes.nr_seq_grupo
                       AND membro.ie_situacao = 'A'
                       AND (
                           UPPER(membro.nm_usuario_exec) = UPPER(:username)
                           OR UPPER(membro.nm_usuario) = UPPER(:username)
                           OR EXISTS (
                               SELECT 1
                                 FROM pessoa_usuarios_v usuario
                                WHERE usuario.cd_pessoa_fisica = membro.cd_pessoa_fisica
                                  AND UPPER(usuario.nm_usuario) = UPPER(:username)
                           )
                       )
                ) THEN 'S'
               ELSE 'N'
           END AS ie_usuario_pertence_grupo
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
    "LIBERADO PARA FECHAMENTO",
    "AUDITORIA TÉCNICA FINALIZADA",
    "EM ETAPA ANTERIOR À AUDITORIA TÉCNICA",
}
FINALIZED_AUDIT_STATUS_CODES = {
    "T",
    "L",
    "AUDITORIA_TECNICA_FINALIZADA",
    "ETAPA_ANTERIOR_AUDITORIA_TECNICA",
}


class AuditReadOnlyError(ValueError):
    """Ação de escrita solicitada para uma auditoria bloqueada para edição."""


def get_audit_editability(
    connection: Any, audit_number: int, username: str | None = None
) -> dict[str, Any]:
    """Obtém o status mais recente da análise e informa se ela aceita alterações."""
    cursor = connection.cursor()
    try:
        cursor.execute(
            AUDIT_EDITABILITY_SQL,
            {"audit_number": audit_number, "username": username or ""},
        )
        row = cursor.fetchone()
    finally:
        cursor.close()

    status = str(row[0] or "").strip() if row else ""
    status_code = str(row[1] or "").strip() if row and len(row) > 1 else ""
    group_number = row[2] if row and len(row) > 2 else None
    responsible_username = str(row[3] or "").strip() if row and len(row) > 3 else ""
    belongs_to_group = str(row[4] or "").strip().upper() == "S" if row and len(row) > 4 else False

    reason_code = ""
    message = ""
    if status_code.upper() == "A" and group_number is not None:
        if not belongs_to_group:
            reason_code = "USER_NOT_IN_RESPONSIBLE_GROUP"
            message = "Você não pertence ao grupo responsável por esta análise e não pode editá-la."
        elif responsible_username.upper() != (username or "").strip().upper():
            reason_code = "USER_NOT_RESPONSIBLE"
            message = "Você não é o responsável por esta análise e não pode editá-la."

    is_finalized = (
        status_code.upper() in FINALIZED_AUDIT_STATUS_CODES
        or status.upper() in FINALIZED_AUDIT_STATUSES
    )
    return {
        "status": status,
        "statusCode": status_code,
        "readOnly": is_finalized or bool(reason_code),
        "reasonCode": reason_code,
        "message": message,
    }


def ensure_audit_editable(
    connection: Any, audit_number: int, username: str | None = None
) -> None:
    """Impede gravações quando a análise geral já foi encerrada."""
    editability = get_audit_editability(connection, audit_number, username)
    if editability["readOnly"]:
        if editability["message"]:
            raise AuditReadOnlyError(editability["message"])
        if editability["statusCode"] == "AUDITORIA_TECNICA_FINALIZADA":
            raise AuditReadOnlyError("A auditoria técnica foi finalizada e não pode ser editada.")
        if editability["statusCode"] == "ETAPA_ANTERIOR_AUDITORIA_TECNICA":
            raise AuditReadOnlyError("Esta auditoria ainda será revisada pela auditoria técnica e não pode ser editada.")
        if editability["statusCode"] == "L":
            raise AuditReadOnlyError("Esta auditoria foi liberada para fechamento e não pode ser editada.")
        raise AuditReadOnlyError("O atendimento foi encerrado e esta auditoria não pode ser editada.")
