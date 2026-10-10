"""Catálogo e configuração dos perfis de auditoria do Tasy."""

from fastapi import APIRouter, Depends, HTTPException, Query

from app.models.audit.audit_roles import AUDIT_ROLE_NAMES
from app.schemas.admin.profiles.profile_auditors import (
    ProfileBulkRolePayload,
    ProfileRolePayload,
)
from app.security.catalog_access import require_profile_catalog_access
from app.security.session import require_authenticated_connection
from app.services.admin.profiles.profile_auditors_data import (
    delete_profile_role,
    get_profile_catalog,
    get_profile_catalog_access,
    inactivate_profile_role,
    save_profile_role,
    save_profile_roles,
)
from app.services.auth.session.user_connection import get_user_connection
from app.services.observability.audit_event_logging import record_audit_event

router = APIRouter(prefix="/profile-auditors", tags=["Cadastros"])


@router.get("/access")
def get_profile_catalog_access_data(
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        return get_profile_catalog_access(
            db_connection,
            session["username"],
            session.get("profile_code"),
        )
    finally:
        db_connection.close()


@router.get("")
def get_profile_catalog_data(
    connection: str = Query(...),
    search: str | None = Query(default=None, max_length=100),
    _session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, _session)
    try:
        return get_profile_catalog(db_connection, search)
    finally:
        db_connection.close()


@router.put("/bulk/role")
def save_profile_roles_in_bulk(
    payload: ProfileBulkRolePayload,
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        try:
            updated_count = save_profile_roles(
                db_connection,
                payload.profile_codes,
                payload.role,
                session["username"],
            )
        except ValueError as error:
            raise HTTPException(status_code=409, detail=str(error)) from error
        except LookupError as error:
            raise HTTPException(status_code=404, detail=str(error)) from error
        access = get_profile_catalog_access(
            db_connection,
            session["username"],
            session.get("profile_code"),
        )
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="catalog_bulk_changed",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="PROFILE_ROLE",
            resource_id="bulk",
            http_method="PUT",
            endpoint="/profile-auditors/bulk/role",
            http_status=200,
            details={"affected_count": updated_count, "new_code": payload.role},
        )
        return {
            "profileCodes": payload.profile_codes,
            "updatedCount": updated_count,
            "role": payload.role,
            "roleName": AUDIT_ROLE_NAMES[payload.role],
            "access": access,
        }
    finally:
        db_connection.close()


@router.put("/{profile_code}")
def update_profile_role(
    profile_code: int,
    payload: ProfileRolePayload,
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        try:
            if payload.active:
                save_profile_role(
                    db_connection,
                    profile_code,
                    payload.role,
                    session["username"],
                )
            else:
                inactivate_profile_role(db_connection, profile_code, session["username"])
        except ValueError as error:
            raise HTTPException(status_code=409, detail=str(error)) from error
        except LookupError as error:
            raise HTTPException(status_code=404, detail=str(error)) from error
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="catalog_record_changed",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="PROFILE_ROLE",
            resource_id=profile_code,
            http_method="PUT",
            endpoint="/profile-auditors/{profile_code}",
            http_status=200,
            details={
                "changed_fields": ["active", "role"] if payload.active else ["active"],
                "new_code": payload.role if payload.active else "INACTIVE",
            },
        )
        return {"profileCode": profile_code, "active": payload.active}
    finally:
        db_connection.close()


@router.delete("/{profile_code}")
def remove_profile_role(
    profile_code: int,
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        try:
            delete_profile_role(db_connection, profile_code)
        except ValueError as error:
            raise HTTPException(status_code=409, detail=str(error)) from error
        except LookupError as error:
            raise HTTPException(status_code=404, detail=str(error)) from error
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="catalog_record_changed",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="PROFILE_ROLE",
            resource_id=profile_code,
            http_method="DELETE",
            endpoint="/profile-auditors/{profile_code}",
            http_status=200,
            details={"changed_fields": ["role"]},
        )
        return {"removed": True, "profileCode": profile_code}
    finally:
        db_connection.close()
