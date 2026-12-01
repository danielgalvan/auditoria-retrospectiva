"""Endpoint de encaminhamento de auditorias entre grupos."""

from fastapi import APIRouter, Body, Depends, HTTPException, Query

from app.errors.http import internal_http_error
from app.security.session import require_authenticated_connection
from app.security.auditor_roles import require_audit_edit_access
from app.services.audit.workflow.audit_editability import (
    clear_start_analysis_decision,
    get_audit_editability,
    get_start_analysis_decision,
)
from app.services.audit.workflow.audit_forwarding import forward_audit
from app.services.audit.workflow.audit_return_to_nursing import return_audit_to_nursing
from app.services.audit.listing.audit_list_data import get_audit_list_data
from app.services.auth.session.user_connection import managed_user_connection
from app.services.observability.audit_event_logging import record_audit_event

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


@router.post(
    "/{audit_number}/forwarding",
    dependencies=[Depends(require_audit_edit_access)],
)
def forward_audit_to_group(
    audit_number: int,
    destination_group: int = Query(..., gt=0),
    observation: str = Body("", embed=True, max_length=4000),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Encaminha a auditoria ao grupo selecionado e devolve o registro atualizado."""
    with managed_user_connection(connection, session) as db_connection:
        username = (session.get("username") or "").strip()
        editability = get_audit_editability(
            db_connection,
            audit_number,
            username,
            get_start_analysis_decision(session, audit_number),
        )
        can_forward = bool(editability.get("canForward"))
        current_group = editability.get("responsibleGroup")

        if not can_forward or not current_group:
            raise HTTPException(
                status_code=403,
                detail="Você não pode encaminhar esta auditoria para outro grupo.",
            )
        if destination_group == int(current_group):
            raise HTTPException(
                status_code=409,
                detail="Selecione um grupo diferente do grupo atual da auditoria.",
            )

        try:
            forward_audit(
                db_connection,
                observation.strip(),
                destination_group,
                audit_number,
                int(current_group),
                username,
                int(session.get("establishment", 1)),
            )
        except Exception as error:
            if "ORA-20311" in str(error):
                raise HTTPException(
                    status_code=409,
                    detail="Selecione um grupo diferente do grupo atual da auditoria.",
                ) from error
            raise internal_http_error(
                error,
                detail="Não foi possível encaminhar a auditoria. Atualize a análise e tente novamente.",
                context="Falha ao encaminhar auditoria entre grupos.",
            ) from error

        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="audit_forwarded",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="ANALYSIS",
            resource_id=audit_number,
            http_method="POST",
            endpoint="/audits/{audit_number}/forwarding",
            http_status=200,
            details={"new_code": destination_group},
        )
        clear_start_analysis_decision(session, audit_number)
        refreshed = get_audit_list_data(
            db_connection, nr_seq_analise=audit_number, current_username=username
        )
        return {"audit": refreshed[0] if refreshed else None}


@router.post(
    "/{audit_number}/return-to-nursing",
    dependencies=[Depends(require_audit_edit_access)],
)
def return_audit_to_nursing_group(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Retorna a análise ao grupo e ao auditor de Enfermagem da etapa anterior."""
    with managed_user_connection(connection, session) as db_connection:
        username = (session.get("username") or "").strip()
        editability = get_audit_editability(
            db_connection,
            audit_number,
            username,
            get_start_analysis_decision(session, audit_number),
        )
        group_history_sequence = editability.get("auditGroupSequence")

        if (
            not editability.get("canForward")
            or not editability.get("isResponsible")
            or not editability.get("isMedicalGroup")
            or not group_history_sequence
        ):
            raise HTTPException(
                status_code=403,
                detail="Você não pode retornar esta análise à Enfermagem.",
            )

        try:
            return_audit_to_nursing(
                db_connection,
                audit_number,
                int(group_history_sequence),
                username,
                int(session.get("establishment", 1)),
            )
        except Exception as error:
            if any(
                code in str(error)
                for code in ("ORA-20851", "ORA-20852", "ORA-20853", "ORA-20854")
            ):
                raise HTTPException(status_code=409, detail=str(error)) from error
            raise internal_http_error(
                error,
                detail="Não foi possível retornar a análise à Enfermagem. Atualize a análise e tente novamente.",
                context="Falha ao retornar auditoria à Enfermagem.",
            ) from error

        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="audit_returned_to_nursing",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="ANALYSIS",
            resource_id=audit_number,
            http_method="POST",
            endpoint="/audits/{audit_number}/return-to-nursing",
            http_status=200,
            details={"current_group_history_sequence": group_history_sequence},
        )
        clear_start_analysis_decision(session, audit_number)
        refreshed = get_audit_list_data(
            db_connection, nr_seq_analise=audit_number, current_username=username
        )
        return {"audit": refreshed[0] if refreshed else None}
