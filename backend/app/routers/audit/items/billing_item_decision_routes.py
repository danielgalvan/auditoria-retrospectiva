"""Rotas para decisões individuais dos itens faturados."""

from typing import Any

from fastapi import APIRouter, Depends, Query

from app.routers.audit.items.billing_item_decision_route_helpers import (
    execute_billing_item_decision_command,
)
from app.routers.audit.items.billing_items_route_helpers import (
    _require_current_transaction,
)
from app.schemas.audit.billing_advance_audit_decision import (
    BillingAdvanceAuditDecisionPayload,
)
from app.schemas.audit.billing_item_glosa import (
    BillingItemGlosaPayload,
    BillingItemReleasePayload,
    BillingItemTissGlosaPayload,
)
from app.security.auditor_roles import require_audit_edit_access
from app.security.session import require_authenticated_connection
from app.services.audit.items.billing_advance_audit_decision import (
    save_billing_advance_audit_decision,
)
from app.services.audit.items.billing_item_glosa import (
    add_tiss_glosa_to_billing_item,
    gloss_billing_item,
    release_billing_item,
)
from app.services.audit.occurrences.audit_occurrence_commands import (
    activate_audit_occurrences,
)
from app.services.audit.occurrences.audit_occurrence_queries import (
    get_audit_occurrences,
)
from app.services.auth.session.user_connection import managed_user_connection


router = APIRouter()


@router.post(
    "/{audit_number}/billing-items/advance-audit-decision",
    dependencies=[Depends(require_audit_edit_access)],
)
def save_billing_advance_audit_item_decision(
    audit_number: int,
    payload: BillingAdvanceAuditDecisionPayload,
    connection: str = Query(...),
    transaction_id: int = Query(..., ge=1),
    session: dict = Depends(require_authenticated_connection),
):
    """Salva na análise de cobrança uma cópia editável da decisão antecipada."""
    _require_current_transaction(session, audit_number, transaction_id)
    with managed_user_connection(connection, session) as db_connection:
        return execute_billing_item_decision_command(
            db_connection,
            connection_name=connection,
            session=session,
            audit_number=audit_number,
            action="billing_advance_audit_decision_saved",
            endpoint="/audits/{audit_number}/billing-items/advance-audit-decision",
            resource_id=payload.procedure_account_id or payload.material_account_id,
            event_details={
                "source_analysis_number": payload.source_analysis_number,
                "guide_sequence": payload.guide_sequence,
                "guide_item_sequence": payload.guide_item_sequence,
                "item_type": payload.item_type,
            },
            public_error=(
                "Não foi possível salvar a decisão da autorização na análise de cobrança. "
                "Atualize a análise e tente novamente."
            ),
            context="Falha ao salvar decisão de auditoria antecipada na cobrança.",
            requires_editability=False,
            command=lambda _editability: _save_advance_audit_decision(
                db_connection,
                audit_number,
                payload,
                session["username"],
            ),
        )


def _save_advance_audit_decision(
    db_connection: Any,
    audit_number: int,
    payload: BillingAdvanceAuditDecisionPayload,
    username: str,
) -> dict[str, bool]:
    save_billing_advance_audit_decision(
        db_connection,
        analysis_number=audit_number,
        account_number=payload.account_number,
        procedure_account_id=payload.procedure_account_id,
        material_account_id=payload.material_account_id,
        source_analysis_number=payload.source_analysis_number,
        guide_sequence=payload.guide_sequence,
        guide_item_sequence=payload.guide_item_sequence,
        item_type=payload.item_type,
        authorized_quantity=payload.authorized_quantity,
        notes=payload.notes.strip(),
        glosa_sequences=payload.glosa_sequences,
        username=username,
    )
    db_connection.commit()
    return {"success": True}


@router.post(
    "/{audit_number}/billing-items/tiss-glosas",
    dependencies=[Depends(require_audit_edit_access)],
)
def add_audit_billing_item_tiss_glosa(
    audit_number: int,
    payload: BillingItemTissGlosaPayload,
    connection: str = Query(...),
    transaction_id: int = Query(..., ge=1),
    session: dict = Depends(require_authenticated_connection),
):
    _require_current_transaction(session, audit_number, transaction_id)
    with managed_user_connection(connection, session) as db_connection:

        def command(editability: dict[str, Any] | None) -> dict[str, Any]:
            add_tiss_glosa_to_billing_item(
                db_connection,
                audit_number=audit_number,
                transaction_id=transaction_id,
                account_number=payload.account_number,
                procedure_account_id=payload.procedure_account_id,
                material_account_id=payload.material_account_id,
                procedure_participant_id=payload.procedure_participant_id,
                tiss_motive_id=payload.tiss_motive_id,
                establishment=int(session.get("establishment", 1)),
                username=session["username"],
            )
            activate_audit_occurrences(
                db_connection,
                audit_number,
                payload.account_number,
                (editability or {}).get("responsibleGroup"),
                session["username"],
                payload.procedure_account_id,
                payload.material_account_id,
                payload.procedure_participant_id,
                "S",
            )
            return {
                "success": True,
                "occurrences": get_audit_occurrences(
                    db_connection, audit_number, payload.account_number
                ),
            }

        return execute_billing_item_decision_command(
            db_connection,
            connection_name=connection,
            session=session,
            audit_number=audit_number,
            action="billing_item_tiss_glosa_added",
            endpoint="/audits/{audit_number}/billing-items/tiss-glosas",
            resource_id=(
                payload.material_account_id
                or payload.procedure_participant_id
                or payload.procedure_account_id
            ),
            event_details={
                "account_number": payload.account_number,
                "tiss_motive_id": payload.tiss_motive_id,
            },
            public_error=(
                "Não foi possível adicionar a glosa TISS ao item. "
                "Atualize a análise e tente novamente."
            ),
            context="Falha ao adicionar glosa TISS a item faturado.",
            command=command,
        )


@router.post(
    "/{audit_number}/billing-items/gloss",
    dependencies=[Depends(require_audit_edit_access)],
)
def gloss_audit_billing_item(
    audit_number: int,
    payload: BillingItemGlosaPayload,
    connection: str = Query(...),
    transaction_id: int = Query(..., ge=1),
    session: dict = Depends(require_authenticated_connection),
):
    _require_current_transaction(session, audit_number, transaction_id)
    with managed_user_connection(connection, session) as db_connection:

        def command(editability: dict[str, Any] | None) -> dict[str, bool]:
            gloss_billing_item(
                db_connection,
                audit_number=audit_number,
                transaction_id=transaction_id,
                account_number=payload.account_number,
                procedure_account_id=payload.procedure_account_id,
                material_account_id=payload.material_account_id,
                procedure_participant_id=payload.procedure_participant_id,
                motive_id=payload.motive_id,
                discounted_quantity=payload.discounted_quantity,
                notes=payload.notes.strip(),
                establishment=int(session.get("establishment", 1)),
                group_sequence=(editability or {}).get("responsibleGroup"),
                username=session["username"],
            )
            return {"success": True}

        return execute_billing_item_decision_command(
            db_connection,
            connection_name=connection,
            session=session,
            audit_number=audit_number,
            action="billing_item_glossed",
            endpoint="/audits/{audit_number}/billing-items/gloss",
            resource_id=(
                payload.material_account_id
                or payload.procedure_participant_id
                or payload.procedure_account_id
            ),
            event_details={
                "account_number": payload.account_number,
                "discounted_quantity": payload.discounted_quantity,
            },
            public_error="Não foi possível aplicar a glosa no item. Atualize a análise e tente novamente.",
            context="Falha ao aplicar glosa em item faturado.",
            command=command,
        )


@router.post(
    "/{audit_number}/billing-items/release",
    dependencies=[Depends(require_audit_edit_access)],
)
def release_audit_billing_item(
    audit_number: int,
    payload: BillingItemReleasePayload,
    connection: str = Query(...),
    transaction_id: int = Query(..., ge=1),
    session: dict = Depends(require_authenticated_connection),
):
    _require_current_transaction(session, audit_number, transaction_id)
    with managed_user_connection(connection, session) as db_connection:

        def command(editability: dict[str, Any] | None) -> dict[str, bool]:
            release_billing_item(
                db_connection,
                audit_number=audit_number,
                transaction_id=transaction_id,
                account_number=payload.account_number,
                procedure_account_id=payload.procedure_account_id,
                material_account_id=payload.material_account_id,
                procedure_participant_id=payload.procedure_participant_id,
                motive_id=payload.motive_id,
                released_quantity=payload.released_quantity,
                notes=payload.notes.strip(),
                establishment=int(session.get("establishment", 1)),
                group_sequence=(editability or {}).get("responsibleGroup"),
                username=session["username"],
            )
            return {"success": True}

        return execute_billing_item_decision_command(
            db_connection,
            connection_name=connection,
            session=session,
            audit_number=audit_number,
            action="billing_item_decision_saved",
            endpoint="/audits/{audit_number}/billing-items/release",
            resource_id=(
                payload.material_account_id
                or payload.procedure_participant_id
                or payload.procedure_account_id
            ),
            event_details={
                "account_number": payload.account_number,
                "released_quantity": payload.released_quantity,
            },
            public_error="Não foi possível salvar a decisão do item. Atualize a análise e tente novamente.",
            context="Falha ao salvar decisão de liberação de item faturado.",
            command=command,
        )
