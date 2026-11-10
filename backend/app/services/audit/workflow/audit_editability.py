"""Adaptador da editabilidade calculada pelo pacote Oracle de interface."""

from typing import Any

import oracledb

AUDIT_START_ANALYSIS_DECISIONS_KEY = "audit_start_analysis_decisions"


class AuditReadOnlyError(ValueError):
    """Ação de escrita solicitada para uma auditoria bloqueada para edição."""


def get_audit_editability(
    connection: Any,
    audit_number: int,
    username: str | None = None,
    start_analysis_decision: str | None = None,
) -> dict[str, Any]:
    """Lê o contrato calculado por INTERFACE_AUDITORIA_VISIBILIDADE_PCK."""
    cursor = connection.cursor()
    result_cursor = None
    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_VISIBILIDADE_PCK.OBTER_EDITABILIDADE",
            [
                audit_number,
                username or "",
                "N" if start_analysis_decision == "declined" else "",
                result,
            ],
        )
        result_cursor = result.getvalue()
        row = result_cursor.fetchone()
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()

    def value(index: int, default: Any = None) -> Any:
        return (
            row[index]
            if row and len(row) > index and row[index] is not None
            else default
        )

    return {
        "status": str(value(0, "")).strip(),
        "statusCode": str(value(1, "")).strip(),
        "responsibleGroup": value(2),
        "auditGroupSequence": value(3),
        "responsibleUsername": str(value(4, "")).strip(),
        "finalizedGroupSequence": value(5),
        "finalizedGroupNumber": value(6),
        "readOnly": str(value(9, "")).strip().upper() == "S",
        "reasonCode": str(value(10, "")).strip(),
        "message": str(value(11, "")).strip(),
        "requiresStartConfirmation": str(value(12, "")).strip().upper() == "S",
        "isTechnicalGroup": str(value(8, "")).strip().upper() == "S",
        "isFinalized": str(value(13, "")).strip().upper() == "S",
        "isResponsible": str(value(14, "")).strip().upper() == "S",
        "canForward": str(value(15, "")).strip().upper() == "S",
        "requiresResponsibleChoice": str(value(16, "")).strip().upper() == "S",
        "isMedicalGroup": str(value(17, "")).strip().upper() == "S",
    }


def ensure_audit_editable(
    connection: Any,
    audit_number: int,
    username: str | None = None,
    start_analysis_decision: str | None = None,
) -> None:
    """Impede gravações conforme decisão centralizada no Oracle."""
    editability = get_audit_editability(
        connection, audit_number, username, start_analysis_decision
    )
    if not editability["readOnly"]:
        return
    if editability["message"]:
        raise AuditReadOnlyError(editability["message"])
    messages = {
        "AUDITORIA_TECNICA_FINALIZADA": "A auditoria técnica foi finalizada e não pode ser editada.",
        "ETAPA_ANTERIOR_AUDITORIA_TECNICA": "Esta auditoria ainda será revisada pela auditoria técnica e não pode ser editada.",
        "L": "Esta auditoria foi liberada para fechamento e não pode ser editada.",
    }
    raise AuditReadOnlyError(
        messages.get(
            editability["statusCode"],
            "O atendimento foi encerrado e esta auditoria não pode ser editada.",
        )
    )


def get_start_analysis_decision(session: dict[str, Any], audit_number: int) -> str:
    return str(
        session.get(AUDIT_START_ANALYSIS_DECISIONS_KEY, {}).get(str(audit_number), "")
    )


def set_start_analysis_decision(
    session: dict[str, Any], audit_number: int, decision: str
) -> None:
    decisions = dict(session.get(AUDIT_START_ANALYSIS_DECISIONS_KEY, {}))
    decisions[str(audit_number)] = decision
    session[AUDIT_START_ANALYSIS_DECISIONS_KEY] = decisions


def clear_start_analysis_decision(session: dict[str, Any], audit_number: int) -> None:
    decisions = dict(session.get(AUDIT_START_ANALYSIS_DECISIONS_KEY, {}))
    decisions.pop(str(audit_number), None)
    session[AUDIT_START_ANALYSIS_DECISIONS_KEY] = decisions
