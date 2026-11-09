"""Rotas da conferência individual e em lote dos itens faturados."""

from fastapi import APIRouter, Depends, HTTPException, Query

from app.errors.http import internal_http_error
from app.services.audit.workflow.audit_editability import get_audit_editability
from app.security.session import require_authenticated_connection
from app.security.auditor_roles import require_audit_edit_access
from app.services.observability.audit_event_logging import record_audit_event
from app.services.audit.items.billing_item_checks import (
    BillingItemChecklistError,
    get_billing_item_checks,
    set_all_billing_item_checks,
    set_billing_item_check,
)
from app.services.audit.items.billing_item_transactions import (
    get_saved_billing_transaction,
)
from app.services.auth.session.user_connection import managed_user_connection
from app.schemas.audit.billing_item_checks import (
    BillingItemCheckBulkUpdate,
    BillingItemCheckUpdate,
)

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


def _require_current_transaction(
    session: dict, audit_number: int, transaction_id: int
) -> None:
    if get_saved_billing_transaction(session, audit_number) != transaction_id:
        raise HTTPException(
            status_code=409,
            detail="A transação de itens faturados não pertence à sessão atual.",
        )


@router.get("/{audit_number}/billing-item-checks")
def get_audit_billing_item_checks(
    audit_number: int,
    connection: str = Query(...),
    transaction_id: int = Query(..., ge=1),
    session: dict = Depends(require_authenticated_connection),
):
    """Retorna a lista de itens elegíveis e o estado de conferência da análise."""
    _require_current_transaction(session, audit_number, transaction_id)
    with managed_user_connection(connection, session) as db_connection:
        try:
            items = get_billing_item_checks(db_connection, audit_number, transaction_id)
            checked_count = sum(item["checked"] for item in items)
            return {
                "transactionId": transaction_id,
                "items": items,
                "totalCount": len(items),
                "checkedCount": checked_count,
                "complete": checked_count == len(items),
            }
        except BillingItemChecklistError as error:
            raise HTTPException(status_code=error.status_code, detail=str(error)) from error


@router.put(
    "/{audit_number}/billing-item-checks",
    dependencies=[Depends(require_audit_edit_access)],
)
def update_audit_billing_item_check(
    audit_number: int,
    payload: BillingItemCheckUpdate,
    connection: str = Query(...),
    transaction_id: int = Query(..., ge=1),
    session: dict = Depends(require_authenticated_connection),
):
    """Marca ou desmarca um item da transação atual como conferido."""
    _require_current_transaction(session, audit_number, transaction_id)
    with managed_user_connection(connection, session) as db_connection:
        username = (session.get("username") or "").strip()
        try:
            editability = get_audit_editability(db_connection, audit_number, username)
            if (
                editability.get("readOnly")
                or not editability.get("auditGroupSequence")
                or not editability.get("isResponsible")
            ):
                raise HTTPException(
                    status_code=403,
                    detail="Somente o auditor responsável pode conferir os itens desta análise.",
                )

            set_billing_item_check(
                db_connection,
                audit_number,
                transaction_id,
                payload.item_type,
                payload.source_id,
                payload.checked,
                username,
            )
            record_audit_event(
                connection,
                session,
                category="CHANGE",
                action="billing_item_checked"
                if payload.checked
                else "billing_item_unchecked",
                outcome="SUCCEEDED",
                source="BACKEND",
                resource_type="ANALYSIS_ITEM",
                resource_id=payload.source_id,
                http_method="PUT",
                endpoint="/audits/{audit_number}/billing-item-checks",
                http_status=200,
                details={"audit_number": audit_number, "item_type": payload.item_type},
            )
            items = get_billing_item_checks(db_connection, audit_number, transaction_id)
            checked_count = sum(item["checked"] for item in items)
            return {
                "transactionId": transaction_id,
                "items": items,
                "totalCount": len(items),
                "checkedCount": checked_count,
                "complete": checked_count == len(items),
            }
        except HTTPException:
            raise
        except BillingItemChecklistError as error:
            raise HTTPException(status_code=error.status_code, detail=str(error)) from error
        except Exception as error:
            db_connection.rollback()
            raise internal_http_error(
                error,
                detail="Não foi possível atualizar a conferência do item. Atualize a análise e tente novamente.",
                context="Falha ao atualizar a conferência de item faturado.",
            ) from error


@router.put(
    "/{audit_number}/billing-item-checks/all",
    dependencies=[Depends(require_audit_edit_access)],
)
def update_all_audit_billing_item_checks(
    audit_number: int,
    payload: BillingItemCheckBulkUpdate,
    connection: str = Query(...),
    transaction_id: int = Query(..., ge=1),
    session: dict = Depends(require_authenticated_connection),
):
    """Marca ou desmarca em lote todos os itens elegíveis da análise."""
    _require_current_transaction(session, audit_number, transaction_id)
    with managed_user_connection(connection, session) as db_connection:
        username = (session.get("username") or "").strip()
        try:
            editability = get_audit_editability(db_connection, audit_number, username)
            if (
                editability.get("readOnly")
                or not editability.get("auditGroupSequence")
                or not editability.get("isResponsible")
            ):
                raise HTTPException(
                    status_code=403,
                    detail="Somente o auditor responsável pode conferir os itens desta análise.",
                )

            set_all_billing_item_checks(
                db_connection,
                audit_number,
                transaction_id,
                payload.checked,
                username,
            )
            items = get_billing_item_checks(db_connection, audit_number, transaction_id)
            checked_count = sum(item["checked"] for item in items)
            record_audit_event(
                connection,
                session,
                category="CHANGE",
                action="billing_items_checked_all"
                if payload.checked
                else "billing_items_unchecked_all",
                outcome="SUCCEEDED",
                source="BACKEND",
                resource_type="ANALYSIS",
                resource_id=audit_number,
                http_method="PUT",
                endpoint="/audits/{audit_number}/billing-item-checks/all",
                http_status=200,
                details={"checked": payload.checked, "total_count": len(items)},
            )
            return {
                "transactionId": transaction_id,
                "items": items,
                "totalCount": len(items),
                "checkedCount": checked_count,
                "complete": checked_count == len(items),
            }
        except HTTPException:
            raise
        except BillingItemChecklistError as error:
            raise HTTPException(status_code=error.status_code, detail=str(error)) from error
        except Exception as error:
            db_connection.rollback()
            raise internal_http_error(
                error,
                detail="Não foi possível atualizar a conferência dos itens. Atualize a análise e tente novamente.",
                context="Falha ao atualizar a conferência de itens faturados.",
            ) from error
