from fastapi import APIRouter, Depends, HTTPException, Query

from app.security.session import require_authenticated_connection
from app.security.audit_permissions import ensure_audit_route_editable
from app.security.auditor_roles import require_audit_edit_access
from app.services.auth.session.user_connection import managed_user_connection
from app.services.audit.workflow.audit_editability import get_audit_editability
from app.services.observability.audit_event_logging import record_audit_event
from app.services.audit.items.billing_item_glosa import revert_honoraria_participant_glosa
from app.schemas.audit.billing_item_glosa import BillingItemParticipantReversalPayload
from app.routers.audit.items.billing_items_route_helpers import _require_current_transaction


router = APIRouter()


@router.post(
    "/{audit_number}/billing-items/revert-participant-glosa",
    dependencies=[Depends(require_audit_edit_access)],
)
def revert_audit_honoraria_participant_glosa(
    audit_number: int,
    payload: BillingItemParticipantReversalPayload,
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
            updated_transaction_id = revert_honoraria_participant_glosa(
                db_connection,
                audit_number=audit_number,
                transaction_id=transaction_id,
                account_number=payload.account_number,
                procedure_account_id=payload.procedure_account_id,
                procedure_participant_id=payload.procedure_participant_id,
                work_item_id=payload.work_item_id,
                motive_id=payload.motive_id,
                notes=payload.notes.strip(),
                establishment=int(session.get("establishment", 1)),
                group_sequence=editability.get("responsibleGroup"),
                username=session["username"],
            )
            transactions = dict(session.get("audit_billing_transaction_ids") or {})
            transactions[str(audit_number)] = updated_transaction_id
            session["audit_billing_transaction_ids"] = transactions
            session["audit_billing_transaction_id"] = updated_transaction_id
            record_audit_event(
                connection,
                session,
                category="CHANGE",
                action="honoraria_participant_glosa_reverted",
                outcome="SUCCEEDED",
                source="BACKEND",
                resource_type="ANALYSIS_ITEM",
                resource_id=payload.procedure_participant_id,
                http_method="POST",
                endpoint="/audits/{audit_number}/billing-items/revert-participant-glosa",
                http_status=200,
                details={
                    "audit_number": audit_number,
                    "account_number": payload.account_number,
                    "procedure_account_id": payload.procedure_account_id,
                    "procedure_participant_id": payload.procedure_participant_id,
                },
            )
            return {"success": True, "transactionId": updated_transaction_id}
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
        except HTTPException:
            raise
        except Exception as error:
            db_connection.rollback()
            raise HTTPException(
                status_code=502,
                detail=f"Não foi possível desfazer a glosa do participante: {error}",
            ) from error
