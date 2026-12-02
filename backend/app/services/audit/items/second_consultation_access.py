"""Regras de acesso para edição na ficha de Segunda Consulta."""

from typing import Any

from app.services.audit.items.billing_item_batch_progress import (
    get_active_billing_item_batch,
)
from app.services.audit.items.audit_group_access import (
    get_second_consultation_edit_code,
)
from app.services.audit.workflow.audit_access_logging import get_audit_access_mode
from app.services.audit.workflow.audit_editability import (
    get_audit_editability,
    get_start_analysis_decision,
)

def get_second_consultation_edit_access(
    connection: Any,
    audit_number: int,
    connection_name: str,
    session: dict,
    action: str,
) -> dict[str, str | bool | int]:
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
    access_code = get_second_consultation_edit_code(
        connection,
        audit_number,
        editability.get("responsibleGroup"),
        session.get("username"),
        session.get("profile_role"),
        get_audit_access_mode(session, audit_number),
        editability.get("statusCode"),
        editability.get("isFinalized"),
        editability.get("reasonCode"),
    )
    if access_code == "OK":
        return {
            "canEdit": True,
            "message": "",
            "httpStatus": 200,
            "responsibleGroup": editability.get("responsibleGroup") or 0,
        }

    messages = {
        "NOT_FOUND": ("Auditoria não encontrada.", 404),
        "FINALIZED": (
            editability.get("message")
            or "Esta auditoria foi finalizada e não pode mais ser editada.",
            409,
        ),
        "VIEW_ROLE": ("O papel Visualização permite apenas consultar auditorias.", 403),
        "VIEW_MODE": ("Esta análise está em modo de visualização.", 409),
        "READ_ONLY": (editability.get("message") or "Esta auditoria não pode ser editada.", 409),
        "GROUP_NOT_FOUND": ("Não foi possível identificar o grupo atual da análise.", 409),
        "NO_GROUP_ACCESS": (
            f"Somente auditores ativos do grupo de 2ª Consulta podem {action}.",
            403,
        ),
    }
    message, http_status = messages.get(
        access_code,
        ("Não foi possível validar o acesso à auditoria.", 403),
    )
    if access_code == "NO_GROUP_ACCESS":
        return {
            "canEdit": False,
            "message": message,
            "httpStatus": http_status,
            "responsibleGroup": editability.get("responsibleGroup") or 0,
        }
    return {
        "canEdit": False,
        "message": message,
        "httpStatus": http_status,
        "responsibleGroup": editability.get("responsibleGroup") or 0,
    }
