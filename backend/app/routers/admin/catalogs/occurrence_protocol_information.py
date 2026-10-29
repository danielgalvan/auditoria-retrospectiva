"""Rotas da informação protocolar associada às ocorrências."""

from fastapi import APIRouter, Depends, HTTPException, Path, Query

from app.schemas.admin.catalogs.occurrences import OccurrenceProtocolInformationPayload
from app.security.catalog_access import require_profile_catalog_access
from app.services.admin.catalogs.occurrence_protocol_information import (
    get_occurrence_protocol_information,
    save_occurrence_protocol_information,
)
from app.services.auth.session.user_connection import get_user_connection
from app.services.observability.audit_event_logging import record_audit_event

router = APIRouter()


@router.get("/{occurrence_sequence}/protocol-information")
def get_occurrence_protocol_information_route(
    occurrence_sequence: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        information = get_occurrence_protocol_information(
            db_connection, occurrence_sequence
        )
        if information is None:
            raise HTTPException(
                status_code=404, detail="Ocorrência ativa não encontrada no Tasy."
            )
        return information
    finally:
        db_connection.close()


@router.put("/{occurrence_sequence}/protocol-information")
def save_occurrence_protocol_information_route(
    payload: OccurrenceProtocolInformationPayload,
    occurrence_sequence: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        try:
            save_occurrence_protocol_information(
                db_connection,
                occurrence_sequence,
                {
                    "technicalDescription": payload.technical_description,
                    "showTechnicalDescription": payload.show_technical_description,
                    "indications": payload.indications,
                    "showIndications": payload.show_indications,
                    "releaseCriteria": payload.release_criteria,
                    "showReleaseCriteria": payload.show_release_criteria,
                    "remunerationCriteria": payload.remuneration_criteria,
                    "showRemunerationCriteria": payload.show_remuneration_criteria,
                    "exchangeRemunerationCriteria": payload.exchange_remuneration_criteria,
                    "showExchangeRemunerationCriteria": payload.show_exchange_remuneration_criteria,
                    "references": payload.references,
                    "showReferences": payload.show_references,
                },
                session["username"],
            )
            information = get_occurrence_protocol_information(
                db_connection, occurrence_sequence
            )
        except LookupError as error:
            raise HTTPException(status_code=404, detail=str(error)) from error
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error

        if information is None:
            raise HTTPException(
                status_code=404, detail="Ocorrência ativa não encontrada no Tasy."
            )

        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="occurrence_protocol_information_updated",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="OCCURRENCE_PROTOCOL_INFORMATION",
            resource_id=occurrence_sequence,
            http_method="PUT",
            endpoint="/occurrence-catalogs/{occurrence_sequence}/protocol-information",
            http_status=200,
            details={
                "visible_fields": [
                    field
                    for field, visible in (
                        ("technical_description", payload.show_technical_description),
                        ("indications", payload.show_indications),
                        ("release_criteria", payload.show_release_criteria),
                        ("remuneration_criteria", payload.show_remuneration_criteria),
                        (
                            "exchange_remuneration_criteria",
                            payload.show_exchange_remuneration_criteria,
                        ),
                        ("references", payload.show_references),
                    )
                    if visible
                ]
            },
        )
        return information
    finally:
        db_connection.close()
