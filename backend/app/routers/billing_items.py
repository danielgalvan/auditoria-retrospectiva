from time import perf_counter
from typing import Literal

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from app.security.session import require_authenticated_connection
from app.services.application_logs import record_log
from app.services.billing_item_checks import (
    BillingItemChecklistError,
    get_billing_item_checks,
    set_all_billing_item_checks,
    set_billing_item_check,
)
from app.services.billing_items_data import (
    activate_billing_items,
    get_billing_general_items,
    get_billing_header_data,
    get_billing_items,
    has_billing_items_source,
)
from app.services.audit_editability import get_audit_editability
from app.services.audit_event_logging import record_audit_event
from app.services.performance_metrics import schedule_endpoint_metric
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


def _saved_audit_transaction(session: dict, audit_number: int) -> int | None:
    transactions = session.get("audit_billing_transaction_ids") or {}
    transaction_id = transactions.get(str(audit_number))
    if transaction_id is None:
        transaction_id = session.get("audit_billing_transaction_id")
    return int(transaction_id) if transaction_id is not None else None


def _require_current_transaction(session: dict, audit_number: int, transaction_id: int) -> None:
    if _saved_audit_transaction(session, audit_number) != transaction_id:
        raise HTTPException(
            status_code=409,
            detail="A transação de itens faturados não pertence à sessão atual.",
        )


@router.get("/{audit_number}/billing-items")
def get_audit_billing_items(
    audit_number: int,
    background_tasks: BackgroundTasks,
    connection: str = Query(...),
    include_general_items: bool = Query(default=False),
    transaction_id: int | None = Query(default=None, ge=1),
    session: dict = Depends(require_authenticated_connection),
):
    """Ativa e retorna os itens faturados da auditoria."""
    started_at = perf_counter()
    db_connection = None
    try:
        db_connection = get_user_connection(connection, session)
        if not has_billing_items_source(db_connection, audit_number):
            raise HTTPException(
                status_code=409,
                detail=(
                    "Itens faturados indisponíveis: a análise ainda não foi "
                    "persistida na conta médica."
                ),
            )
        saved_transaction_id = _saved_audit_transaction(session, audit_number)
        if transaction_id and transaction_id != saved_transaction_id:
            raise HTTPException(
                status_code=409,
                detail="A transação de itens faturados não pertence à sessão atual.",
            )
        transaction_id = transaction_id or activate_billing_items(
            db_connection, audit_number, session["username"]
        )
        transactions = dict(session.get("audit_billing_transaction_ids") or {})
        transactions[str(audit_number)] = transaction_id
        session["audit_billing_transaction_ids"] = transactions
        session["audit_billing_transaction_id"] = transaction_id
        general_items = (
            get_billing_general_items(db_connection, audit_number, transaction_id)
            if include_general_items
            else []
        )
        response = {
            "transactionId": transaction_id,
            "items": get_billing_items(db_connection, audit_number, transaction_id),
            "generalItems": general_items,
            "includesGeneralItems": include_general_items,
            "header": (
                get_billing_header_data(db_connection, audit_number, transaction_id)
                if include_general_items
                else {}
            ),
        }
        duration_ms = round((perf_counter() - started_at) * 1000)
        record_log(
            "query",
            "billing_items",
            "Itens faturados carregados.",
            {
                "auditNumber": audit_number,
                "transactionId": transaction_id,
                "itemCount": len(response["items"]),
                "durationMs": duration_ms,
            },
        )
        schedule_endpoint_metric(
            background_tasks,
            connection,
            "/audits/:auditNumber/billing-items",
            "GET",
            duration_ms,
            result_count=len(response["items"]) + len(general_items),
        )
        return response
    except HTTPException as error:
        schedule_endpoint_metric(
            background_tasks,
            connection,
            "/audits/:auditNumber/billing-items",
            "GET",
            round((perf_counter() - started_at) * 1000),
            error=error,
        )
        raise
    except Exception as error:
        record_log(
            "error",
            "billing_items_failed",
            "Falha ao carregar itens faturados.",
            {
                "auditNumber": audit_number,
                "errorType": type(error).__name__,
                "error": str(error),
                "durationMs": round((perf_counter() - started_at) * 1000),
            },
        )
        schedule_endpoint_metric(
            background_tasks,
            connection,
            "/audits/:auditNumber/billing-items",
            "GET",
            round((perf_counter() - started_at) * 1000),
            error=error,
        )
        raise
    finally:
        if db_connection:
            db_connection.close()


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
