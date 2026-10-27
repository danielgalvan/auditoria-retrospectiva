from time import perf_counter

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query

from app.security.session import require_authenticated_connection
from app.security.audit_permissions import ensure_audit_route_editable
from app.security.auditor_roles import require_audit_edit_access
from app.services.audit.workflow.audit_editability import get_audit_editability
from app.services.observability.audit_event_logging import record_audit_event
from app.services.audit.items.billing_item_transactions import get_saved_billing_transaction
from app.services.audit.items.billing_item_glosa import (
    add_tiss_glosa_to_billing_item,
    gloss_billing_item,
    release_billing_item,
    revert_honoraria_participant_glosa,
)
from app.schemas.audit.billing_item_glosa import (
    BillingItemGlosaPayload,
    BillingItemParticipantReversalPayload,
    BillingItemReleasePayload,
    BillingItemTissGlosaPayload,
)
from app.schemas.audit.billing_item_access_route import BillingItemAccessRoutePayload
from app.services.audit.occurrences.audit_occurrences_data import (
    activate_audit_occurrences,
    get_audit_occurrences,
)
from app.services.audit.items.billing_items_data import (
    activate_billing_items,
    get_billing_general_items,
    get_billing_header_data,
    get_billing_items,
    has_billing_items_source,
)
from app.services.audit.items.billing_item_access_route import (
    get_billing_item_access_routes,
    update_billing_item_access_route,
)
from app.services.observability.performance_metrics import schedule_endpoint_metric
from app.services.auth.session.user_connection import get_user_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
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
    finally:
        if db_connection:
            db_connection.close()


@router.get("/{audit_number}/billing-items/access-routes")
def get_audit_billing_item_access_routes(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        return {"items": get_billing_item_access_routes(db_connection)}
    finally:
        db_connection.close()


def _require_current_transaction(
    session: dict, audit_number: int, transaction_id: int
) -> None:
    if get_saved_billing_transaction(session, audit_number) != transaction_id:
        raise HTTPException(
            status_code=409,
            detail="A transação de itens faturados não pertence à sessão atual.",
        )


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
    db_connection = get_user_connection(connection, session)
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
    finally:
        db_connection.close()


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
    db_connection = get_user_connection(connection, session)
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
    finally:
        db_connection.close()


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
    db_connection = get_user_connection(connection, session)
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
    finally:
        db_connection.close()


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
    db_connection = get_user_connection(connection, session)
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
    finally:
        db_connection.close()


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
    db_connection = get_user_connection(connection, session)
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
    finally:
        db_connection.close()
