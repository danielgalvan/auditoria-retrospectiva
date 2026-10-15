"""Endpoints do catálogo de motivos TISS usados nas glosas."""

from fastapi import APIRouter, Depends, HTTPException, Query

from app.schemas.admin.catalogs.tiss_glosa_reasons import (
    TissGlosaReasonsBulkUpdatePayload,
)
from app.security.catalog_access import require_profile_catalog_access
from app.services.admin.catalogs.tiss_glosa_reasons_catalog import (
    get_tiss_glosa_reason_catalog,
    set_tiss_glosa_reasons_configuration,
    set_tiss_glosa_reasons_enabled,
    set_tiss_glosa_reasons_opinion_required,
)
from app.services.auth.session.user_connection import get_user_connection
from app.services.observability.audit_event_logging import record_audit_event

router = APIRouter(
    prefix="/tiss-glosa-reasons",
    tags=["Cadastros"],
    dependencies=[Depends(require_profile_catalog_access)],
)


@router.get("")
def get_tiss_glosa_reason_catalog_route(
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        return get_tiss_glosa_reason_catalog(db_connection)
    finally:
        db_connection.close()


@router.put("/bulk")
def update_tiss_glosa_reasons_bulk_route(
    payload: TissGlosaReasonsBulkUpdatePayload,
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        try:
            if payload.enabled is not None:
                if payload.requires_opinion is not None:
                    updated_count = set_tiss_glosa_reasons_configuration(
                        db_connection,
                        payload.reason_sequences,
                        payload.enabled,
                        payload.requires_opinion,
                        session["username"],
                    )
                else:
                    updated_count = set_tiss_glosa_reasons_enabled(
                        db_connection,
                        payload.reason_sequences,
                        payload.enabled,
                        session["username"],
                    )
            else:
                updated_count = set_tiss_glosa_reasons_opinion_required(
                    db_connection,
                    payload.reason_sequences,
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
            action="tiss_glosa_reasons_bulk_changed",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="TISS_GLOSA_REASON",
            resource_id="bulk",
            http_method="PUT",
            endpoint="/tiss-glosa-reasons/bulk",
            http_status=200,
            details={
                "affected_count": updated_count,
                **(
                    {"enabled": payload.enabled}
                    if payload.enabled is not None
                    else {}
                ),
                **(
                    {"requires_opinion": payload.requires_opinion}
                    if payload.requires_opinion is not None
                    else {}
                ),
            },
        )
        return {"updatedCount": updated_count}
    finally:
        db_connection.close()
