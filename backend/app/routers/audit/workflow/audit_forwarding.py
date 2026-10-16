"""Endpoint de encaminhamento de auditorias entre grupos."""

from fastapi import APIRouter, Body, Depends, HTTPException, Query

from app.security.session import require_authenticated_connection
from app.security.auditor_roles import require_audit_edit_access
from app.services.audit.workflow.audit_editability import clear_start_analysis_decision, get_audit_editability
from app.services.audit.workflow.audit_forwarding import forward_audit
from app.services.audit.listing.audit_list_data import get_audit_list_data
from app.services.auth.session.user_connection import get_user_connection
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
    db_connection = get_user_connection(connection, session)
    try:
        username = (session.get("username") or "").strip()
        editability = get_audit_editability(db_connection, audit_number, username)
        status = str(editability.get("status") or "").upper()
        status_code = str(editability.get("statusCode") or "").upper()
        is_waiting = status_code == "G" or status == "AGUARDANDO AUDITORIA"
        is_in_audit = status_code == "A" or status == "EM AUDITORIA"
        is_technical_group = bool(editability.get("isTechnicalGroup"))
        is_responsible = str(editability.get("responsibleUsername") or "").upper() == username.upper()
        can_forward = (is_technical_group and is_waiting) or (
            is_technical_group and is_in_audit and not editability.get("responsibleUsername")
        ) or (is_responsible and is_in_audit)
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
            raise HTTPException(
                status_code=502,
                detail=f"Não foi possível encaminhar a auditoria no Tasy: {error}",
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
    finally:
        db_connection.close()
