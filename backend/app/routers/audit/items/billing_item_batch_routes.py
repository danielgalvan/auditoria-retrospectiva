from logging import getLogger
from time import perf_counter
from uuid import uuid4

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status

from app.security.audit_permissions import ensure_audit_route_editable
from app.security.auditor_roles import require_audit_edit_access
from app.security.session import require_authenticated_connection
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
from app.services.audit.items.billing_item_batch import execute_billing_item_batch
from app.services.audit.items.billing_item_batch_worker import submit_billing_item_batch
from app.services.audit.items.billing_item_error_messages import (
    public_billing_item_failure,
)
from app.routers.audit.items.billing_items_route_helpers import _require_current_transaction
from app.schemas.audit.billing_item_glosa import BillingItemBatchPayload


router = APIRouter()
_LOGGER = getLogger(__name__)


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
    db_connection = None
    reserved = False
    try:
        db_connection = get_user_connection(connection, session)
        reserved = start_billing_item_batch_progress(
            db_connection,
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

        ensure_audit_route_editable(
            db_connection,
            audit_number,
            session,
            batch_operation_id=operation_id,
        )
        editability = get_audit_editability(
            db_connection, audit_number, session.get("username")
        )

        def run_batch() -> None:
            progress_connection = None
            try:
                progress_connection = get_user_connection(connection, session)
                if not mark_billing_item_batch_running(progress_connection, operation_id):
                    return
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
                    # usar os workers limitados do executor deste processo.
                    progress_callback=lambda progress: update_billing_item_batch_progress(
                        progress_connection, operation_id, progress
                    ),
                )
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
                complete_billing_item_batch_progress(
                    progress_connection, operation_id, result
                )
            except Exception as error:
                _LOGGER.exception(
                    "Falha técnica ao processar lote de itens: análise=%s operação=%s",
                    audit_number,
                    operation_id,
                )
                if progress_connection is None:
                    try:
                        progress_connection = get_user_connection(connection, session)
                    except Exception:
                        _LOGGER.exception("Falha ao abrir conexão para encerrar lote.")
                if progress_connection is not None:
                    try:
                        fail_billing_item_batch_progress(
                            progress_connection, operation_id, error
                        )
                    except Exception:
                        _LOGGER.exception("Falha ao persistir erro do lote.")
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
                    error_summary=public_billing_item_failure(error),
                    details={
                        "audit_number": audit_number,
                        "operation": payload.operation,
                        "item_count": len(payload.items),
                    },
                )
            finally:
                if progress_connection is not None:
                    progress_connection.close()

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
        if reserved and db_connection is not None:
            discard_billing_item_batch_progress(db_connection, operation_id)
        raise
    except Exception as error:
        _LOGGER.exception(
            "Falha ao preparar lote de itens: análise=%s operação=%s",
            audit_number,
            operation_id,
        )
        if db_connection is not None:
            if reserved:
                discard_billing_item_batch_progress(db_connection, operation_id)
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
            detail="Não foi possível iniciar o lote de itens. Atualize a análise e tente novamente.",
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
    db_connection = get_user_connection(connection, session)
    try:
        items = list_billing_item_batch_progress(
            db_connection,
            connection=connection,
            username=session["username"],
            limit=100,
        )
    finally:
        db_connection.close()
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
    db_connection = get_user_connection(connection, session)
    try:
        active = get_active_billing_item_batch(
            db_connection, connection, audit_number
        )
    finally:
        db_connection.close()
    return {"locked": active is not None, "operation": active}
