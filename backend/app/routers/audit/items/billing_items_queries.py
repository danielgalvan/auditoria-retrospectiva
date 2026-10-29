from time import perf_counter

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query

from app.security.session import require_authenticated_connection
from app.services.auth.session.user_connection import managed_user_connection
from app.services.audit.items.billing_item_transactions import get_saved_billing_transaction
from app.services.audit.items.billing_items_data import (
    activate_billing_items,
    get_billing_general_items,
    get_billing_header_data,
    get_billing_items,
    has_billing_items_source,
)
from app.services.audit.items.billing_item_access_route import get_billing_item_access_routes
from app.services.observability.performance_metrics import schedule_endpoint_metric


router = APIRouter()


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
    try:
        with managed_user_connection(connection, session) as db_connection:
            if not has_billing_items_source(db_connection, audit_number):
                raise HTTPException(
                    status_code=409,
                    detail=(
                        "Itens faturados indisponíveis: a análise ainda não foi "
                        "persistida na conta médica."
                    ),
                )
            saved_transaction_id = get_saved_billing_transaction(session, audit_number)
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
        schedule_endpoint_metric(
            background_tasks,
            connection,
            "/audits/:auditNumber/billing-items",
            "GET",
            round((perf_counter() - started_at) * 1000),
            error=error,
        )
        raise


@router.get("/{audit_number}/billing-items/access-routes")
def get_audit_billing_item_access_routes(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    with managed_user_connection(connection, session) as db_connection:
        return {"items": get_billing_item_access_routes(db_connection)}
