"""Cadastro de usuários habilitados na equipe do relatório de intercâmbio."""

from fastapi import APIRouter, Depends, HTTPException, Path, Query

from app.models.audit.audit_roles import AUDIT_ROLE_NAMES
from app.schemas.interchange.interchange_doctors import (
    InterchangeDoctorActivePayload,
    InterchangeDoctorBulkRolePayload,
    InterchangeNursePhysicianLinkPayload,
)
from app.security.catalog_access import require_profile_catalog_access
from app.services.observability.audit_event_logging import record_audit_event
from app.services.interchange.doctors.interchange_doctor_catalog import (
    get_interchange_doctor_catalog,
    get_interchange_nurse_physician_links,
    save_interchange_doctor,
    save_interchange_doctor_roles,
    save_interchange_nurse_physician_link,
)
from app.services.auth.session.user_connection import get_user_connection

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


@router.get("/nurse-physician")
def get_interchange_nurse_physician_links_route(
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        return get_interchange_nurse_physician_links(db_connection)
    finally:
        db_connection.close()


@router.put("/nurse-physician/{nurse_member_sequence}")
def update_interchange_nurse_physician_link(
    payload: InterchangeNursePhysicianLinkPayload,
    nurse_member_sequence: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        try:
            save_interchange_nurse_physician_link(
                db_connection,
                nurse_member_sequence,
                payload.doctor_member_sequence,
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
            resource_type="INTERCHANGE_NURSE_PHYSICIAN_LINK",
            resource_id=nurse_member_sequence,
            http_method="PUT",
            endpoint="/interchange-doctors/nurse-physician/{nurse_member_sequence}",
            http_status=200,
            details={
                "changed_fields": ["doctor_member_sequence", "active"],
                "doctor_member_sequence": payload.doctor_member_sequence,
                "active": payload.active,
            },
        )
        return {
            "nurseMemberSequence": nurse_member_sequence,
            "doctorMemberSequence": payload.doctor_member_sequence,
            "active": payload.active,
        }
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


@router.put("/bulk/role")
def update_interchange_doctor_roles(
    payload: InterchangeDoctorBulkRolePayload,
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        try:
            updated_count = save_interchange_doctor_roles(
                db_connection,
                payload.member_sequences,
                payload.role,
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
            resource_type="INTERCHANGE_DOCTOR_ROLE",
            http_method="PUT",
            endpoint="/interchange-doctors/bulk/role",
            http_status=200,
            details={"affected_count": updated_count, "new_code": payload.role},
        )
        return {
            "memberSequences": payload.member_sequences,
            "updatedCount": updated_count,
            "role": payload.role,
            "roleName": AUDIT_ROLE_NAMES[payload.role],
        }
    finally:
        db_connection.close()
