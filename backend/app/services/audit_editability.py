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
          ) THEN NVL(
              temp.ds_status,
              SUBSTR(obter_valor_dominio(3783, analise.ie_status), 1, 255)
          )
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
          ) THEN NVL(temp.ie_status, analise.ie_status)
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
    grupo.nr_sequencia AS nr_seq_aud_conta_grupo,
    grupo.nm_auditor_atual
      FROM pls_analise_conta analise
      LEFT JOIN pls_analise_conta_temp temp
        ON temp.nr_sequencia = analise.nr_sequencia
       AND temp.nr_id_transacao = (
           SELECT MAX(atual.nr_id_transacao)
             FROM pls_analise_conta_temp atual
            WHERE atual.nr_sequencia = analise.nr_sequencia
       )
       LEFT JOIN pls_auditoria_conta_grupo grupo
        ON grupo.nr_seq_analise = analise.nr_sequencia
       AND grupo.nr_seq_grupo = NVL(
           temp.nr_seq_grupo_auditor,
           analise.nr_seq_grupo_auditor
       )
     WHERE analise.nr_sequencia = :audit_number
    )
    SELECT ds_status,
           ie_status,
           nr_seq_grupo,
           nr_seq_aud_conta_grupo,
           nm_auditor_atual,
           (
               SELECT MAX(finalizado.nr_sequencia)
                 KEEP (DENSE_RANK LAST ORDER BY finalizado.dt_liberacao)
                 FROM pls_auditoria_conta_grupo finalizado
                WHERE finalizado.nr_seq_analise = :audit_number
                  AND finalizado.dt_liberacao IS NOT NULL
                  AND UPPER(finalizado.nm_usuario) = UPPER(:username)
           ) AS nr_seq_finalizacao_usuario,
           (
               SELECT MAX(finalizado.nr_seq_grupo)
                 KEEP (DENSE_RANK LAST ORDER BY finalizado.dt_liberacao)
                 FROM pls_auditoria_conta_grupo finalizado
                WHERE finalizado.nr_seq_analise = :audit_number
                  AND finalizado.dt_liberacao IS NOT NULL
                  AND UPPER(finalizado.nm_usuario) = UPPER(:username)
           ) AS nr_seq_grupo_finalizacao_usuario,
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
AUDIT_START_ANALYSIS_DECISIONS_KEY = "audit_start_analysis_decisions"


class AuditReadOnlyError(ValueError):
    """Ação de escrita solicitada para uma auditoria bloqueada para edição."""


def get_audit_editability(
    connection: Any,
    audit_number: int,
    username: str | None = None,
    start_analysis_decision: str | None = None,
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
    audit_group_sequence = row[3] if row and len(row) > 3 else None
    responsible_username = str(row[4] or "").strip() if row and len(row) > 4 else ""
    finalized_group_sequence = row[5] if row and len(row) > 5 else None
    finalized_group_number = row[6] if row and len(row) > 6 else None
    belongs_to_group = str(row[7] or "").strip().upper() == "S" if row and len(row) > 7 else False

    reason_code = ""
    message = ""
    normalized_status = status.upper()
    is_in_audit = status_code.upper() == "A" or normalized_status == "EM AUDITORIA"
    is_waiting_for_audit = normalized_status == "AGUARDANDO AUDITORIA"
    if (is_in_audit or is_waiting_for_audit) and group_number is not None:
        if not belongs_to_group:
            reason_code = "USER_NOT_IN_RESPONSIBLE_GROUP"
            message = (
                "Você não pertence ao grupo responsável por esta análise e não poderá "
                "assumi-la ou editá-la."
                if is_waiting_for_audit
                else "Você não pertence ao grupo responsável por esta análise e não pode editá-la."
            )
        elif (
            is_in_audit
            and responsible_username
            and responsible_username.upper() != (username or "").strip().upper()
        ):
            reason_code = "USER_NOT_RESPONSIBLE"
            message = "Você não é o responsável por esta análise e não pode editá-la."

    is_finalized = (
        status_code.upper() in FINALIZED_AUDIT_STATUS_CODES
        or status.upper() in FINALIZED_AUDIT_STATUSES
    )
    requires_start_confirmation = (
        (is_waiting_for_audit or (is_in_audit and not responsible_username))
        and group_number is not None
        and belongs_to_group
    )
    if requires_start_confirmation and start_analysis_decision == "declined":
        reason_code = "ANALYSIS_NOT_STARTED"
        message = "A análise não foi iniciada e está disponível somente para consulta."

    if finalized_group_sequence and reason_code == "USER_NOT_IN_RESPONSIBLE_GROUP":
        message = (
            "Você finalizou sua análise e ela não pode mais ser editada. "
            "Para reabri-la, use a opção Desfazer finalização."
        )

    return {
        "status": status,
        "statusCode": status_code,
        "responsibleGroup": group_number,
        "auditGroupSequence": audit_group_sequence,
        "responsibleUsername": responsible_username,
        "finalizedGroupSequence": finalized_group_sequence,
        "finalizedGroupNumber": finalized_group_number,
        "readOnly": is_finalized or bool(reason_code),
        "reasonCode": reason_code,
        "message": message,
        "requiresStartConfirmation": requires_start_confirmation,
    }


def ensure_audit_editable(
    connection: Any,
    audit_number: int,
    username: str | None = None,
    start_analysis_decision: str | None = None,
) -> None:
    """Impede gravações quando a análise geral já foi encerrada."""
    editability = get_audit_editability(
        connection, audit_number, username, start_analysis_decision
    )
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


def get_start_analysis_decision(session: dict[str, Any], audit_number: int) -> str:
    """Obtém a decisão de início da análise registrada para a sessão atual."""
    decisions = session.get(AUDIT_START_ANALYSIS_DECISIONS_KEY, {})
    return str(decisions.get(str(audit_number), ""))


def set_start_analysis_decision(
    session: dict[str, Any], audit_number: int, decision: str
) -> None:
    """Registra na sessão a decisão de iniciar ou não a análise pendente."""
    decisions = dict(session.get(AUDIT_START_ANALYSIS_DECISIONS_KEY, {}))
    decisions[str(audit_number)] = decision
    session[AUDIT_START_ANALYSIS_DECISIONS_KEY] = decisions


def clear_start_analysis_decision(session: dict[str, Any], audit_number: int) -> None:
    """Remove a decisão temporária quando a auditoria é aberta novamente."""
    decisions = dict(session.get(AUDIT_START_ANALYSIS_DECISIONS_KEY, {}))
    decisions.pop(str(audit_number), None)
    session[AUDIT_START_ANALYSIS_DECISIONS_KEY] = decisions
