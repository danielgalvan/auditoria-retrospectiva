"""Rotas para atribuir papéis de auditoria a usuários elegíveis."""

from fastapi import APIRouter, Depends, HTTPException, Query

from app.schemas.admin.profiles.user_auditors import (
    UserAuditorBulkDeletePayload,
    UserAuditorBulkRolePayload,
)
from app.security.catalog_access import require_profile_catalog_access
from app.services.admin.profiles.user_auditors_data import (
    delete_user_auditor_roles,
    get_user_auditor_catalog,
    save_user_auditor_roles,
)
from app.services.auth.session.user_connection import get_user_connection
from app.services.observability.audit_event_logging import record_audit_event

router = APIRouter(
    prefix="/user-auditors",
    tags=["Cadastros"],
    dependencies=[Depends(require_profile_catalog_access)],
)


@router.get("")
def list_user_auditors(
    connection: str = Query(...),
    search: str | None = Query(default=None, max_length=100),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        return get_user_auditor_catalog(db_connection, search)
    finally:
        db_connection.close()


@router.put("/bulk/role")
def set_user_auditor_roles(
    payload: UserAuditorBulkRolePayload,
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        try:
            updated_count = save_user_auditor_roles(
                db_connection,
                payload.usernames,
                payload.role,
                session["username"],
            )
        except (LookupError, ValueError) as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="user_audit_roles_changed",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="USER_AUDIT_ROLE",
            http_method="PUT",
            endpoint="/user-auditors/bulk/role",
            http_status=200,
            details={"affected_count": updated_count, "role": payload.role},
        )
        return {"usernames": payload.usernames, "role": payload.role, "updatedCount": updated_count}
    finally:
        db_connection.close()


@router.delete("/bulk")
def clear_user_auditor_roles(
    payload: UserAuditorBulkDeletePayload,
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        try:
            deleted_count = delete_user_auditor_roles(
                db_connection, payload.usernames
            )
        except (LookupError, ValueError) as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="user_audit_roles_removed",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="USER_AUDIT_ROLE",
            http_method="DELETE",
            endpoint="/user-auditors/bulk",
            http_status=200,
            details={"affected_count": deleted_count},
        )
        return {"usernames": payload.usernames, "deletedCount": deleted_count}
    finally:
        db_connection.close()
