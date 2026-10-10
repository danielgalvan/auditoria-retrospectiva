"""Endpoints dos cadastros de motivos de glosa e liberação."""

from fastapi import APIRouter, Depends, HTTPException, Path, Query

from app.schemas.admin.catalogs.discount_reasons import (
    DiscountReasonBulkUpdatePayload,
    DiscountReasonUpdatePayload,
    MotiveType,
)
from app.security.catalog_access import require_profile_catalog_access
from app.services.admin.catalogs.discount_reasons_catalog import (
    get_discount_reason_catalog,
    save_discount_reason,
    save_discount_reason_bulk,
)
from app.services.auth.session.user_connection import get_user_connection
from app.services.observability.audit_event_logging import record_audit_event

router = APIRouter(
    prefix="/discount-reason-catalogs",
    tags=["Cadastros"],
    dependencies=[Depends(require_profile_catalog_access)],
)


@router.get("/{motive_type}")
def get_discount_reason_catalog_route(
    motive_type: MotiveType = Path(...),
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        return get_discount_reason_catalog(
            db_connection,
            int(session.get("establishment") or 1),
            motive_type,
        )
    finally:
        db_connection.close()


@router.put("/{motive_type}/bulk")
def update_discount_reason_catalog_bulk_route(
    payload: DiscountReasonBulkUpdatePayload,
    motive_type: MotiveType = Path(...),
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        try:
            updated_count = save_discount_reason_bulk(
                db_connection,
                int(session.get("establishment") or 1),
                motive_type,
                payload.motive_sequences,
                payload.active,
                payload.requires_opinion,
                session["username"],
            )
        except LookupError as error:
            raise HTTPException(status_code=404, detail=str(error)) from error
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="catalog_bulk_changed",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="DISCOUNT_REASON",
            resource_id=motive_type,
            http_method="PUT",
            endpoint="/discount-reason-catalogs/{motive_type}/bulk",
            http_status=200,
            details={
                "affected_count": updated_count,
                "changed_fields": ["active", "requires_opinion"],
            },
        )
        return {"updatedCount": updated_count}
    finally:
        db_connection.close()


@router.put("/{motive_type}/{motive_sequence}")
def update_discount_reason_route(
    payload: DiscountReasonUpdatePayload,
    motive_type: MotiveType = Path(...),
    motive_sequence: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        try:
            save_discount_reason(
                db_connection,
                int(session.get("establishment") or 1),
                motive_type,
                motive_sequence,
                payload.active,
                payload.requires_opinion,
                session["username"],
                payload.opinion,
                "opinion" in payload.model_fields_set,
            )
        except LookupError as error:
            raise HTTPException(status_code=404, detail=str(error)) from error
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
        changed_fields = ["active", "requires_opinion"]
        if "opinion" in payload.model_fields_set:
            changed_fields.append("opinion")
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="catalog_record_changed",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="DISCOUNT_REASON",
            resource_id=motive_sequence,
            http_method="PUT",
            endpoint="/discount-reason-catalogs/{motive_type}/{motive_sequence}",
            http_status=200,
            details={"changed_fields": changed_fields},
        )
        return {
            "sequence": motive_sequence,
            "active": payload.active,
            "requiresOpinion": payload.requires_opinion,
            "opinionUpdated": "opinion" in payload.model_fields_set,
        }
    finally:
        db_connection.close()
