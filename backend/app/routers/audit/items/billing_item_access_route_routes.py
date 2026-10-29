from fastapi import APIRouter, Depends, HTTPException, Query

from app.security.session import require_authenticated_connection
from app.security.audit_permissions import ensure_audit_route_editable
from app.security.auditor_roles import require_audit_edit_access
from app.services.auth.session.user_connection import managed_user_connection
from app.services.audit.workflow.audit_editability import get_audit_editability
from app.services.observability.audit_event_logging import record_audit_event
from app.services.audit.items.billing_item_access_route import update_billing_item_access_route
from app.schemas.audit.billing_item_access_route import BillingItemAccessRoutePayload
from app.routers.audit.items.billing_items_route_helpers import _require_current_transaction


router = APIRouter()


@router.put(
    "/{audit_number}/billing-items/access-route",
    dependencies=[Depends(require_audit_edit_access)],
)
def update_audit_billing_item_access_route(
    audit_number: int,
    payload: BillingItemAccessRoutePayload,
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
            update_billing_item_access_route(
                db_connection,
                audit_number=audit_number,
                transaction_id=transaction_id,
                account_number=payload.account_number,
                procedure_account_id=payload.procedure_account_id,
                group_sequence=int(editability["responsibleGroup"]),
                establishment=int(session.get("establishment", 1)),
                access_route_code=payload.access_route_code,
                username=session["username"],
            )
            record_audit_event(
                connection,
                session,
                category="CHANGE",
                action="billing_item_access_route_changed",
                outcome="SUCCEEDED",
                source="BACKEND",
                resource_type="ANALYSIS_ITEM",
                resource_id=payload.procedure_account_id,
                http_method="PUT",
                endpoint="/audits/{audit_number}/billing-items/access-route",
                http_status=200,
                details={
                    "audit_number": audit_number,
                    "account_number": payload.account_number,
                    "procedure_account_id": payload.procedure_account_id,
                    "access_route_code": payload.access_route_code,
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
                detail=f"Não foi possível alterar a via de acesso: {error}",
            ) from error
