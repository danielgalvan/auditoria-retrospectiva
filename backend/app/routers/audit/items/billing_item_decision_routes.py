from fastapi import APIRouter, Depends, HTTPException, Query

from app.security.session import require_authenticated_connection
from app.security.audit_permissions import ensure_audit_route_editable
from app.security.auditor_roles import require_audit_edit_access
from app.services.auth.session.user_connection import managed_user_connection
from app.services.audit.workflow.audit_editability import get_audit_editability
from app.services.observability.audit_event_logging import record_audit_event
from app.services.audit.occurrences.audit_occurrence_commands import activate_audit_occurrences
from app.services.audit.occurrences.audit_occurrence_queries import get_audit_occurrences
from app.services.audit.items.billing_item_glosa import (
    add_tiss_glosa_to_billing_item,
    gloss_billing_item,
    release_billing_item,
)
from app.schemas.audit.billing_item_glosa import (
    BillingItemGlosaPayload,
    BillingItemReleasePayload,
    BillingItemTissGlosaPayload,
)
from app.schemas.audit.billing_advance_audit_decision import (
    BillingAdvanceAuditDecisionPayload,
)
from app.services.audit.items.billing_advance_audit_decision import (
    save_billing_advance_audit_decision,
)
from app.routers.audit.items.billing_items_route_helpers import _require_current_transaction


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
        try:
            ensure_audit_route_editable(db_connection, audit_number, session)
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
                username=session["username"],
            )
            db_connection.commit()
            record_audit_event(
                connection,
                session,
                category="CHANGE",
                action="billing_advance_audit_decision_saved",
                outcome="SUCCEEDED",
                source="BACKEND",
                resource_type="ANALYSIS_ITEM",
                resource_id=payload.procedure_account_id or payload.material_account_id,
                http_method="POST",
                endpoint="/audits/{audit_number}/billing-items/advance-audit-decision",
                http_status=200,
                details={
                    "audit_number": audit_number,
                    "source_analysis_number": payload.source_analysis_number,
                    "guide_sequence": payload.guide_sequence,
                    "guide_item_sequence": payload.guide_item_sequence,
                    "item_type": payload.item_type,
                },
            )
            return {"success": True}
        except ValueError as error:
            db_connection.rollback()
            raise HTTPException(status_code=422, detail=str(error)) from error
        except HTTPException:
            raise
        except Exception as error:
            db_connection.rollback()
            raise HTTPException(
                status_code=502,
                detail=f"Não foi possível salvar a decisão da autorização na análise de cobrança: {error}",
            ) from error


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
        try:
            ensure_audit_route_editable(db_connection, audit_number, session)
            editability = get_audit_editability(
                db_connection, audit_number, session.get("username")
            )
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
                editability.get("responsibleGroup"),
                session["username"],
                payload.procedure_account_id,
                payload.material_account_id,
                payload.procedure_participant_id,
                "S",
            )
            record_audit_event(
                connection,
                session,
                category="CHANGE",
                action="billing_item_tiss_glosa_added",
                outcome="SUCCEEDED",
                source="BACKEND",
                resource_type="ANALYSIS_ITEM",
                resource_id=(
                    payload.material_account_id
                    or payload.procedure_participant_id
                    or payload.procedure_account_id
                ),
                http_method="POST",
                endpoint="/audits/{audit_number}/billing-items/tiss-glosas",
                http_status=200,
                details={
                    "audit_number": audit_number,
                    "account_number": payload.account_number,
                    "tiss_motive_id": payload.tiss_motive_id,
                },
            )
            return {
                "success": True,
                "occurrences": get_audit_occurrences(
                    db_connection, audit_number, payload.account_number
                ),
            }
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
        except HTTPException:
            raise
        except Exception as error:
            db_connection.rollback()
            raise HTTPException(
                status_code=502,
                detail=f"Não foi possível adicionar a glosa TISS ao item: {error}",
            ) from error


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
        try:
            ensure_audit_route_editable(db_connection, audit_number, session)
            editability = get_audit_editability(
                db_connection, audit_number, session.get("username")
            )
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
                group_sequence=editability.get("responsibleGroup"),
                username=session["username"],
            )
            record_audit_event(
                connection,
                session,
                category="CHANGE",
                action="billing_item_glossed",
                outcome="SUCCEEDED",
                source="BACKEND",
                resource_type="ANALYSIS_ITEM",
                resource_id=(
                    payload.material_account_id
                    or payload.procedure_participant_id
                    or payload.procedure_account_id
                ),
                http_method="POST",
                endpoint="/audits/{audit_number}/billing-items/gloss",
                http_status=200,
                details={
                    "audit_number": audit_number,
                    "account_number": payload.account_number,
                    "discounted_quantity": payload.discounted_quantity,
                },
            )
            return {"success": True}
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
        except HTTPException:
            raise
        except Exception as error:
            db_connection.rollback()
            raise HTTPException(
                status_code=502,
                detail=f"Não foi possível aplicar a glosa no item: {error}",
            ) from error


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
        try:
            ensure_audit_route_editable(db_connection, audit_number, session)
            editability = get_audit_editability(
                db_connection, audit_number, session.get("username")
            )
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
                group_sequence=editability.get("responsibleGroup"),
                username=session["username"],
            )
            record_audit_event(
                connection,
                session,
                category="CHANGE",
                action="billing_item_decision_saved",
                outcome="SUCCEEDED",
                source="BACKEND",
                resource_type="ANALYSIS_ITEM",
                resource_id=(
                    payload.material_account_id
                    or payload.procedure_participant_id
                    or payload.procedure_account_id
                ),
                http_method="POST",
                endpoint="/audits/{audit_number}/billing-items/release",
                http_status=200,
                details={
                    "audit_number": audit_number,
                    "account_number": payload.account_number,
                    "released_quantity": payload.released_quantity,
                },
            )
            return {"success": True}
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
        except HTTPException:
            raise
        except Exception as error:
            db_connection.rollback()
            raise HTTPException(
                status_code=502,
                detail=f"Não foi possível salvar a decisão do item: {error}",
            ) from error
