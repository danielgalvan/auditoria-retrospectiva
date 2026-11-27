"""Consulta e grava a decisão da ficha de Segunda Consulta."""

import logging

from fastapi import APIRouter, Depends, HTTPException, Query

from app.schemas.audit.second_consultation_decisions import (
    SecondConsultationDecisionPayload,
)
from app.security.auditor_roles import require_audit_edit_access
from app.security.session import require_authenticated_connection
from app.services.audit.items.second_consultation_decisions import (
    get_second_consultation_decision,
    save_second_consultation_decision,
)
from app.services.audit.items.second_consultation_item_decisions import (
    apply_second_consultation_item_decision,
)
from app.services.audit.items.second_consultation_access import (
    get_second_consultation_edit_access,
)
from app.services.auth.session.user_connection import managed_user_connection
from app.services.audit.workflow.audit_editability import (
    clear_start_analysis_decision,
    get_audit_editability,
    get_start_analysis_decision,
)
from app.services.audit.workflow.audit_finalize import finalize_audit
from app.services.audit.pending_issues.pending_issue_rules import (
    PendingIssuesPreventFinalization,
)
from app.services.audit.pending_issues.pending_issues_data import get_pending_issues
from app.services.observability.audit_event_logging import record_audit_event

_LOGGER = logging.getLogger(__name__)

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


def _ensure_second_consultation_access(
    db_connection, audit_number: int, connection: str, session: dict
) -> dict:
    access = get_second_consultation_edit_access(
        db_connection, audit_number, connection, session, "registrar decisões"
    )
    if not access["canEdit"]:
        raise HTTPException(
            status_code=int(access["httpStatus"]), detail=str(access["message"])
        )
    return get_audit_editability(
        db_connection,
        audit_number,
        session.get("username"),
        get_start_analysis_decision(session, audit_number),
    )


@router.get("/{audit_number}/second-consultation/decision")
def get_audit_second_consultation_decision(
    audit_number: int,
    nr_seq_guia: int = Query(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    with managed_user_connection(connection, session) as db_connection:
        _ensure_second_consultation_access(
            db_connection, audit_number, connection, session
        )
        return get_second_consultation_decision(db_connection, audit_number, nr_seq_guia)


@router.put(
    "/{audit_number}/second-consultation/decision",
    dependencies=[Depends(require_audit_edit_access)],
)
def save_audit_second_consultation_decision(
    audit_number: int,
    payload: SecondConsultationDecisionPayload,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    with managed_user_connection(connection, session) as db_connection:
        editability = _ensure_second_consultation_access(
            db_connection, audit_number, connection, session
        )
        try:
            if payload.decision == "sem_acao":
                result = save_second_consultation_decision(
                    db_connection,
                    audit_number,
                    payload.nr_seq_guia,
                    payload.decision,
                    payload.complement,
                    session["username"],
                )
                record_audit_event(
                    connection,
                    session,
                    category="CHANGE",
                    action="second_consultation_sem_acao",
                    outcome="SUCCEEDED",
                    source="BACKEND",
                    resource_type="ANALYSIS_GUIDE",
                    resource_id=f"{audit_number}:{payload.nr_seq_guia}",
                    http_method="PUT",
                    endpoint="/audits/{audit_number}/second-consultation/decision",
                    http_status=200,
                    details={
                        "audit_number": audit_number,
                        "guide_sequence": payload.nr_seq_guia,
                    },
                )
                return {**result, "processedItems": 0, "groupFinalized": False}

            group_sequence = editability.get("responsibleGroup")
            if not group_sequence:
                raise HTTPException(
                    status_code=409,
                    detail="Não foi possível identificar o grupo atual da análise.",
                )

            processed_items = apply_second_consultation_item_decision(
                db_connection,
                audit_number,
                payload.nr_seq_guia,
                payload.decision,
                payload.complement,
                session["username"],
                session,
                int(group_sequence),
                int(session.get("establishment", 1)),
            )
            result = save_second_consultation_decision(
                db_connection,
                audit_number,
                payload.nr_seq_guia,
                payload.decision,
                payload.complement,
                session["username"],
            )
            try:
                finalize_audit(
                    db_connection,
                    audit_number,
                    int(group_sequence),
                    session["username"],
                    int(session.get("establishment", 1)),
                    check_tasy_consistency=False,
                )
            except PendingIssuesPreventFinalization as error:
                pending_details = []
                try:
                    pending_details = [
                        issue
                        for issue in get_pending_issues(db_connection, audit_number)
                        if not issue.get("resolved")
                    ]
                except Exception:
                    _LOGGER.exception(
                        "Não foi possível listar as pendências da análise %s.",
                        audit_number,
                    )

                pending_count = len(pending_details) or error.pending_count
                if pending_count:
                    pending_label = "pendência" if pending_count == 1 else "pendências"
                    message = (
                        "A decisão foi aplicada aos itens, mas o grupo não foi finalizado "
                        f"porque há {pending_count} {pending_label} em aberto."
                    )
                else:
                    message = (
                        "A decisão foi aplicada aos itens, mas o Tasy bloqueou a "
                        "finalização por uma pendência que não foi possível identificar."
                    )
                if pending_details:
                    message += "\n\nPendências que bloqueiam a finalização:"
                    for issue in pending_details[:5]:
                        account = issue.get("accountNumber") or "Conta não identificada"
                        item_id = (
                            issue.get("procedureAccountId")
                            or issue.get("materialAccountId")
                            or issue.get("procedureParticipantId")
                        )
                        item_description = f", item {item_id}" if item_id else ""
                        title = str(issue.get("title") or "Pendência sem título").strip()
                        text = str(issue.get("text") or "").strip()
                        description = (
                            f" — {text[:240]}{'…' if len(text) > 240 else ''}"
                            if text
                            else ""
                        )
                        message += f"\n• {account}{item_description}: {title}{description}"
                    if len(pending_details) > 5:
                        message += (
                            f"\n• Mais {len(pending_details) - 5} pendência(s); "
                            "consulte a lista de pendências da auditoria."
                        )
                else:
                    message += (
                        "\nConsulte a lista de pendências da auditoria para identificar "
                        "o que falta antes de tentar finalizar novamente."
                    )
                message += "\nResolva-as e salve novamente para finalizar o grupo."
                raise HTTPException(
                    status_code=409,
                    detail=message,
                ) from error
            except Exception as error:
                _LOGGER.exception(
                    "Decisão da Segunda Consulta aplicada, mas a análise %s não foi finalizada.",
                    audit_number,
                )
                raise HTTPException(
                    status_code=502,
                    detail=(
                        "A decisão foi aplicada aos itens, mas não foi possível finalizar o grupo. "
                        "Atualize a ficha e salve novamente para tentar concluir."
                    ),
                ) from error

            clear_start_analysis_decision(session, audit_number)
            record_audit_event(
                connection,
                session,
                category="CHANGE",
                action=f"second_consultation_{payload.decision}",
                outcome="SUCCEEDED",
                source="BACKEND",
                resource_type="ANALYSIS_GUIDE",
                resource_id=f"{audit_number}:{payload.nr_seq_guia}",
                http_method="PUT",
                endpoint="/audits/{audit_number}/second-consultation/decision",
                http_status=200,
                details={
                    "audit_number": audit_number,
                    "guide_sequence": payload.nr_seq_guia,
                    "processed_items": processed_items,
                    "group_finalized": True,
                },
            )
            return {**result, "processedItems": processed_items, "groupFinalized": True}
        except ValueError as error:
            raise HTTPException(status_code=409, detail=str(error)) from error
