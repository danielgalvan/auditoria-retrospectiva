"""Cadastro de médicos habilitados no relatório de intercâmbio."""

from fastapi import APIRouter, Depends, HTTPException, Path, Query

from app.schemas.interchange_doctors import InterchangeDoctorActivePayload
from app.security.catalog_access import require_profile_catalog_access
from app.services.audit_event_logging import record_audit_event
from app.services.interchange_doctor_catalog import (
    get_interchange_doctor_catalog,
    save_interchange_doctor,
)
from app.services.user_connection import get_user_connection

router = APIRouter(
    prefix="/interchange-doctors",
    tags=["Cadastros"],
    dependencies=[Depends(require_profile_catalog_access)],
)


@router.get("")
def get_interchange_doctors(
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        return get_interchange_doctor_catalog(db_connection)
    finally:
        db_connection.close()


@router.put("/{member_sequence}")
def update_interchange_doctor(
    payload: InterchangeDoctorActivePayload,
    member_sequence: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        try:
            save_interchange_doctor(
                db_connection,
                member_sequence,
                payload.active,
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
            action="catalog_record_changed",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="INTERCHANGE_DOCTOR",
            resource_id=member_sequence,
            http_method="PUT",
            endpoint="/interchange-doctors/{member_sequence}",
            http_status=200,
            details={
                "changed_fields": ["active"],
                "new_code": "ACTIVE" if payload.active else "INACTIVE",
            },
        )
        return {"memberSequence": member_sequence, "active": payload.active}
    finally:
        db_connection.close()
