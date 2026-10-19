"""Consulta do catálogo de ocorrências ativas do Tasy."""

from fastapi import APIRouter, Depends, HTTPException, Path, Query

from app.schemas.admin.catalogs.occurrences import OccurrenceConfigurationPayload
from app.security.catalog_access import require_profile_catalog_access
from app.services.admin.catalogs.occurrences_catalog import (
    get_occurrence_catalog,
    get_occurrence_filter_items,
    get_occurrence_rule_filters,
    get_occurrence_rules,
    save_occurrence_configuration,
)
from app.services.auth.session.user_connection import get_user_connection
from app.services.observability.audit_event_logging import record_audit_event

router = APIRouter(
    prefix="/occurrence-catalogs",
    tags=["Cadastros"],
    dependencies=[Depends(require_profile_catalog_access)],
)


@router.get("")
def get_occurrence_catalog_route(
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        return get_occurrence_catalog(db_connection)
    finally:
        db_connection.close()


@router.get("/{occurrence_sequence}/rules")
def get_occurrence_rules_route(
    occurrence_sequence: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        return get_occurrence_rules(db_connection, occurrence_sequence)
    finally:
        db_connection.close()


@router.get("/{occurrence_sequence}/rules/{rule_sequence}/filters")
def get_occurrence_rule_filters_route(
    occurrence_sequence: int = Path(..., gt=0),
    rule_sequence: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        return get_occurrence_rule_filters(db_connection, occurrence_sequence, rule_sequence)
    finally:
        db_connection.close()


@router.get("/{occurrence_sequence}/rules/{rule_sequence}/filters/{filter_sequence}/items")
def get_occurrence_filter_items_route(
    occurrence_sequence: int = Path(..., gt=0),
    rule_sequence: int = Path(..., gt=0),
    filter_sequence: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        return get_occurrence_filter_items(
            db_connection, occurrence_sequence, rule_sequence, filter_sequence
        )
    finally:
        db_connection.close()


@router.put("/{occurrence_sequence}")
def save_occurrence_configuration_route(
    payload: OccurrenceConfigurationPayload,
    occurrence_sequence: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        try:
            save_occurrence_configuration(
                db_connection,
                occurrence_sequence,
                payload.occurrence_type,
                payload.enabled,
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
            action="occurrence_catalog_changed",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="OCCURRENCE",
            resource_id=occurrence_sequence,
            http_method="PUT",
            endpoint="/occurrence-catalogs/{occurrence_sequence}",
            http_status=200,
            details={
                "occurrence_type": payload.occurrence_type,
                "enabled": payload.enabled,
            },
        )
        return {
            "sequence": occurrence_sequence,
            "occurrenceType": payload.occurrence_type,
            "enabled": payload.enabled,
        }
    finally:
        db_connection.close()
