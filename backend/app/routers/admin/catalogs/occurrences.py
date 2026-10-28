"""Consulta do catálogo de ocorrências ativas do Tasy."""

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Path,
    Query,
)

from app.routers.attachments.responses import (
    attachment_download_response,
    attachment_preview_response,
)
from app.schemas.admin.catalogs.occurrences import (
    OccurrenceConfigurationPayload,
    OccurrenceProtocolInformationPayload,
)
from app.security.catalog_access import require_profile_catalog_access
from app.services.admin.catalogs.occurrence_attachments import (
    get_occurrence_attachment_path,
    get_occurrence_attachments,
)
from app.services.admin.catalogs.occurrences_catalog import (
    get_occurrence_catalog,
    save_occurrence_configuration,
)
from app.services.admin.catalogs.occurrence_protocol_information import (
    get_occurrence_protocol_information,
    save_occurrence_protocol_information,
)
from app.services.attachments.tasy.tasy_attachment_client import (
    download_tasy_attachment,
    get_tasy_attachment,
)
from app.services.attachments.metadata.audit_attachments_data import (
    get_attachment_file_name,
)
from app.services.auth.session.user_connection import get_user_connection
from app.services.observability.audit_event_logging import record_audit_event

router = APIRouter(
    prefix="/occurrence-catalogs",
    tags=["Cadastros"],
    dependencies=[Depends(require_profile_catalog_access)],
)


@router.get("/{occurrence_sequence}/attachments")
def get_occurrence_attachments_route(
    occurrence_sequence: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        return get_occurrence_attachments(db_connection, occurrence_sequence)
    finally:
        db_connection.close()


@router.get("/{occurrence_sequence}/attachments/{attachment_sequence}/content")
def get_occurrence_attachment_content_route(
    occurrence_sequence: int = Path(..., gt=0),
    attachment_sequence: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        storage_path = get_occurrence_attachment_path(
            db_connection, occurrence_sequence, attachment_sequence
        )
    finally:
        db_connection.close()
    if not storage_path:
        raise HTTPException(
            status_code=404, detail="Anexo não encontrado nesta ocorrência."
        )

    content, media_type = get_tasy_attachment(connection, session, storage_path)
    file_name = get_attachment_file_name(storage_path)
    record_audit_event(
        connection,
        session,
        category="ACCESS",
        action="occurrence_attachment_previewed",
        outcome="SUCCEEDED",
        source="BACKEND",
        resource_type="OCCURRENCE_ATTACHMENT",
        resource_id=attachment_sequence,
        http_method="GET",
        endpoint="/occurrence-catalogs/{occurrence_sequence}/attachments/{attachment_sequence}/content",
        http_status=200,
    )
    return attachment_preview_response(content, media_type, file_name)


@router.get("/{occurrence_sequence}/attachments/{attachment_sequence}/download")
def download_occurrence_attachment_route(
    occurrence_sequence: int = Path(..., gt=0),
    attachment_sequence: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        storage_path = get_occurrence_attachment_path(
            db_connection, occurrence_sequence, attachment_sequence
        )
    finally:
        db_connection.close()
    if not storage_path:
        raise HTTPException(
            status_code=404, detail="Anexo não encontrado nesta ocorrência."
        )

    content, file_name = download_tasy_attachment(connection, session, storage_path)
    record_audit_event(
        connection,
        session,
        category="ACCESS",
        action="occurrence_attachment_downloaded",
        outcome="SUCCEEDED",
        source="BACKEND",
        resource_type="OCCURRENCE_ATTACHMENT",
        resource_id=attachment_sequence,
        http_method="GET",
        endpoint="/occurrence-catalogs/{occurrence_sequence}/attachments/{attachment_sequence}/download",
        http_status=200,
    )
    return attachment_download_response(content, file_name)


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
