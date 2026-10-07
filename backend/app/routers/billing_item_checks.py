"""Rotas da conferência individual e em lote dos itens faturados."""

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from app.services.audit_editability import get_audit_editability
from app.security.session import require_authenticated_connection
from app.services.audit_event_logging import record_audit_event
from app.services.billing_item_checks import (
    BillingItemChecklistError,
    get_billing_item_checks,
    set_all_billing_item_checks,
    set_billing_item_check,
)
from app.services.billing_item_transactions import get_saved_billing_transaction
from app.services.user_connection import get_user_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


class BillingItemCheckUpdate(BaseModel):
    item_type: Literal["P", "M"]
    source_id: int = Field(ge=1)
    checked: bool


class BillingItemCheckBulkUpdate(BaseModel):
    checked: bool


def _require_current_transaction(session: dict, audit_number: int, transaction_id: int) -> None:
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
    db_connection = get_user_connection(connection, session)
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
    finally:
        db_connection.close()


@router.put("/{audit_number}/billing-item-checks")
def update_audit_billing_item_check(
    audit_number: int,
    payload: BillingItemCheckUpdate,
    connection: str = Query(...),
    transaction_id: int = Query(..., ge=1),
    session: dict = Depends(require_authenticated_connection),
):
    """Marca ou desmarca um item da transação atual como conferido."""
    _require_current_transaction(session, audit_number, transaction_id)
    db_connection = get_user_connection(connection, session)
    username = (session.get("username") or "").strip()
    try:
        editability = get_audit_editability(db_connection, audit_number, username)
        if (
            editability.get("readOnly")
            or not editability.get("auditGroupSequence")
            or editability.get("responsibleUsername", "").upper() != username.upper()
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
            action="billing_item_checked" if payload.checked else "billing_item_unchecked",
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
        raise HTTPException(
            status_code=502,
            detail=f"Não foi possível atualizar a conferência do item: {error}",
        ) from error
    finally:
        db_connection.close()


@router.put("/{audit_number}/billing-item-checks/all")
def update_all_audit_billing_item_checks(
    audit_number: int,
    payload: BillingItemCheckBulkUpdate,
    connection: str = Query(...),
    transaction_id: int = Query(..., ge=1),
    session: dict = Depends(require_authenticated_connection),
):
    """Marca ou desmarca em lote todos os itens elegíveis da análise."""
    _require_current_transaction(session, audit_number, transaction_id)
    db_connection = get_user_connection(connection, session)
    username = (session.get("username") or "").strip()
    try:
        editability = get_audit_editability(db_connection, audit_number, username)
        if (
            editability.get("readOnly")
            or not editability.get("auditGroupSequence")
            or editability.get("responsibleUsername", "").upper() != username.upper()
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
            action="billing_items_checked_all" if payload.checked else "billing_items_unchecked_all",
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
        raise HTTPException(
            status_code=502,
            detail=f"Não foi possível atualizar a conferência dos itens: {error}",
        ) from error
    finally:
        db_connection.close()
