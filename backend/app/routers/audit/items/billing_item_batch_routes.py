from time import perf_counter
from uuid import uuid4

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status

from app.security.session import require_authenticated_connection
from app.security.audit_permissions import ensure_audit_route_editable
from app.security.auditor_roles import require_audit_edit_access
from app.services.auth.session.user_connection import get_user_connection
from app.services.audit.workflow.audit_editability import get_audit_editability
from app.services.observability.audit_event_logging import record_audit_event
from app.services.observability.performance_metrics import schedule_endpoint_metric
from app.services.audit.items.billing_item_batch_progress import (
    complete_billing_item_batch_progress,
    discard_billing_item_batch_progress,
    fail_billing_item_batch_progress,
    get_active_billing_item_batch,
    list_billing_item_batch_progress,
    mark_billing_item_batch_running,
    start_billing_item_batch_progress,
    update_billing_item_batch_progress,
)
from app.services.audit.items.billing_item_batch_worker import submit_billing_item_batch
from app.services.audit.items.billing_item_batch import execute_billing_item_batch
from app.schemas.audit.billing_item_glosa import BillingItemBatchPayload
from app.routers.audit.items.billing_items_route_helpers import _require_current_transaction


router = APIRouter()


@router.post(
    "/{audit_number}/billing-items/batch",
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(require_audit_edit_access)],
)
def process_audit_billing_items_batch(
    audit_number: int,
    background_tasks: BackgroundTasks,
    payload: BillingItemBatchPayload,
    connection: str = Query(...),
    transaction_id: int = Query(..., ge=1),
    session: dict = Depends(require_authenticated_connection),
):
    """Aplica glosa/liberação e reversões em lote, com resultado por item."""
    _require_current_transaction(session, audit_number, transaction_id)
    if payload.operation in {"gloss", "release", "undo_release"} and not payload.tiss_motive_id:
        raise HTTPException(
            status_code=422,
            detail="Selecione um motivo TISS para os itens.",
        )

    started_at = perf_counter()
    operation_id = str(payload.operation_id or uuid4())
    reserved = start_billing_item_batch_progress(
        operation_id,
        audit_number=audit_number,
        transaction_id=transaction_id,
        connection=connection,
        username=session["username"],
        operation=payload.operation,
        total=len(payload.items),
        purpose=payload.purpose,
        display_details=payload.display_details,
    )
    if not reserved:
        raise HTTPException(
            status_code=409,
            detail="Já existe um lote em andamento nesta análise.",
        )

    db_connection = None
    try:
        db_connection = get_user_connection(connection, session)
        ensure_audit_route_editable(
            db_connection,
            audit_number,
            session,
            batch_operation_id=operation_id,
        )
        editability = get_audit_editability(
            db_connection, audit_number, session.get("username")
        )
        db_connection.close()
        db_connection = None

        def run_batch() -> None:
            mark_billing_item_batch_running(operation_id)
            try:
                result = execute_billing_item_batch(
                    None,
                    audit_number=audit_number,
                    transaction_id=transaction_id,
                    payload=payload,
                    establishment=int(session.get("establishment", 1)),
                    responsible_group=editability.get("responsibleGroup"),
                    username=session["username"],
                    connection_factory=lambda: get_user_connection(connection, session),
                    # Mantém serial dentro da análise; análises distintas podem
                    # usar os workers limitados do executor global.
                    progress_callback=lambda progress: update_billing_item_batch_progress(
                        operation_id, progress
                    ),
                )
                updated_transaction_id = result["transaction_id"]
                transactions = dict(session.get("audit_billing_transaction_ids") or {})
                transactions[str(audit_number)] = updated_transaction_id
                session["audit_billing_transaction_ids"] = transactions
                session["audit_billing_transaction_id"] = updated_transaction_id
                record_audit_event(
                    connection,
                    session,
                    category="CHANGE",
                    action=f"billing_items_batch_{payload.operation}",
                    outcome="SUCCEEDED" if not result["failures"] else "PARTIAL",
                    source="BACKEND",
                    resource_type="ANALYSIS_ITEM_BATCH",
                    resource_id=f"{audit_number}:{transaction_id}",
                    http_method="POST",
                    endpoint="/audits/{audit_number}/billing-items/batch",
                    http_status=200,
                    details={
                        "audit_number": audit_number,
                        "operation": payload.operation,
                        "item_count": len(payload.items),
                        "succeeded_count": len(result["succeeded"]),
                        "failure_count": len(result["failures"]),
                        "elapsed_ms": result["elapsed_ms"],
                    },
                )
                complete_billing_item_batch_progress(operation_id, result)
            except Exception as error:
                fail_billing_item_batch_progress(operation_id, str(error))
                record_audit_event(
                    connection,
                    session,
                    category="CHANGE",
                    action=f"billing_items_batch_{payload.operation}",
                    outcome="FAILED",
                    source="BACKEND",
                    resource_type="ANALYSIS_ITEM_BATCH",
                    resource_id=f"{audit_number}:{transaction_id}",
                    http_method="POST",
                    endpoint="/audits/{audit_number}/billing-items/batch",
                    http_status=500,
                    error_summary=str(error),
                    details={
                        "audit_number": audit_number,
                        "operation": payload.operation,
                        "item_count": len(payload.items),
                    },
                )

        schedule_endpoint_metric(
            background_tasks,
            connection,
            "/audits/:auditNumber/billing-items/batch",
            "POST",
            round((perf_counter() - started_at) * 1000),
            result_count=0,
        )
        submit_billing_item_batch(run_batch)
        return {
            "accepted": True,
            "operationId": operation_id,
            "auditNumber": audit_number,
            "operation": payload.operation,
            "purpose": payload.purpose,
            "displayDetails": payload.display_details,
            "status": "queued",
            "total": len(payload.items),
        }
    except HTTPException:
        discard_billing_item_batch_progress(operation_id)
        raise
    except Exception as error:
        discard_billing_item_batch_progress(operation_id)
        if db_connection is not None:
            db_connection.rollback()
        schedule_endpoint_metric(
            background_tasks,
            connection,
            "/audits/:auditNumber/billing-items/batch",
            "POST",
            round((perf_counter() - started_at) * 1000),
            error=error,
        )
        raise HTTPException(
            status_code=502,
            detail=f"Não foi possível processar o lote de itens: {error}",
        ) from error
    finally:
        if db_connection is not None:
            db_connection.close()


@router.get("/billing-items/batches")
def list_audit_billing_item_batches(
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Lista operações do usuário para manter o acompanhamento entre telas."""
    items = list_billing_item_batch_progress(
        connection=connection,
        username=session["username"],
        limit=100,
    )
    transactions = dict(session.get("audit_billing_transaction_ids") or {})
    updated_audits = set()
    for item in items:
        if item["status"] == "completed" and item.get("transactionId"):
            audit_key = str(item["auditNumber"])
            if audit_key not in updated_audits:
                transactions[audit_key] = item["transactionId"]
                updated_audits.add(audit_key)
    if transactions != session.get("audit_billing_transaction_ids"):
        session["audit_billing_transaction_ids"] = transactions
    return {"items": items}


@router.get("/{audit_number}/billing-items/batch-lock")
def get_audit_billing_item_batch_lock(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Informa se outro lote mantém esta análise em somente leitura."""
    active = get_active_billing_item_batch(connection, audit_number)
    return {"locked": active is not None, "operation": active}
