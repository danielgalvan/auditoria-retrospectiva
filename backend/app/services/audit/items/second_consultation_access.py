"""Regras de acesso para edição na ficha de Segunda Consulta."""

from typing import Any

from app.services.audit.items.billing_item_batch_progress import (
    get_active_billing_item_batch,
)
from app.services.audit.items.second_consultation_cid_access import (
    is_second_consultation_group_auditor,
)
from app.services.audit.workflow.audit_access_logging import get_audit_access_mode
from app.services.audit.workflow.audit_editability import (
    get_audit_editability,
    get_start_analysis_decision,
)

_FINALIZED_AUDIT_STATUSES = {
    "T",
    "L",
    "AUDITORIA_TECNICA_FINALIZADA",
    "ETAPA_ANTERIOR_AUDITORIA_TECNICA",
}
_ALLOWED_READ_ONLY_REASONS = {
    "",
    "USER_NOT_RESPONSIBLE",
    "USER_NOT_IN_RESPONSIBLE_GROUP",
    "ANALYSIS_NOT_STARTED",
}


def get_second_consultation_edit_access(
    connection: Any,
    audit_number: int,
    connection_name: str,
    session: dict,
    action: str,
) -> dict[str, str | bool | int]:
    if str(session.get("profile_role") or "").strip().upper() == "V":
        return {
            "canEdit": False,
            "message": "O papel Visualização permite apenas consultar auditorias.",
            "httpStatus": 403,
        }
    if get_audit_access_mode(session, audit_number) == "V":
        return {
            "canEdit": False,
            "message": "Esta análise está em modo de visualização.",
            "httpStatus": 409,
        }
    if get_active_billing_item_batch(connection, connection_name, audit_number):
        return {
            "canEdit": False,
            "message": "Esta análise está somente para leitura enquanto o lote de itens é processado.",
            "httpStatus": 409,
        }

    editability = get_audit_editability(
        connection,
        audit_number,
        session.get("username"),
        get_start_analysis_decision(session, audit_number),
    )
    if not editability.get("statusCode"):
        return {"canEdit": False, "message": "Auditoria não encontrada.", "httpStatus": 404}
    if (
        editability.get("isFinalized")
        or editability.get("statusCode") in _FINALIZED_AUDIT_STATUSES
    ):
        return {
            "canEdit": False,
            "message": editability.get("message")
            or "Esta auditoria foi finalizada e não pode mais ser editada.",
            "httpStatus": 409,
        }
    if editability.get("reasonCode") not in _ALLOWED_READ_ONLY_REASONS:
        return {
            "canEdit": False,
            "message": editability.get("message") or "Esta auditoria não pode ser editada.",
            "httpStatus": 409,
        }
    if not is_second_consultation_group_auditor(
        connection,
        audit_number,
        editability.get("responsibleGroup"),
        session.get("username"),
    ):
        return {
            "canEdit": False,
            "message": f"Somente auditores ativos do grupo de 2ª Consulta podem {action}.",
            "httpStatus": 403,
        }
    return {"canEdit": True, "message": "", "httpStatus": 200}
