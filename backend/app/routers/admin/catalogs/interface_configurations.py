"""Endpoints das configurações globais da interface."""

from fastapi import APIRouter, Depends, HTTPException, Query

from app.schemas.admin.catalogs.interface_configurations import (
    DiscountQuantityInputPayload,
    RoleAssignmentModePayload,
    ShowProfileSwitcherPayload,
    ShowAuditValuesPayload,
)
from app.security.catalog_access import require_profile_catalog_access
from app.security.session import require_authenticated_connection
from app.services.admin.catalogs.interface_configurations import (
    get_interface_configurations,
    save_discount_quantity_input,
    save_role_assignment_mode,
    save_show_profile_switcher,
    save_show_audit_values,
)
from app.services.auth.session.user_connection import get_user_connection
from app.services.observability.audit_event_logging import record_audit_event

router = APIRouter(prefix="/interface-configurations", tags=["Cadastros"])


@router.get("")
def get_interface_configurations_route(
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        return get_interface_configurations(db_connection)
    finally:
        db_connection.close()


@router.put("/show-audit-values")
def save_show_audit_values_route(
    payload: ShowAuditValuesPayload,
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        try:
            result = save_show_audit_values(
                db_connection, payload.enabled, session["username"]
            )
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="interface_configuration_changed",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="INTERFACE_CONFIGURATION",
            resource_id="MOSTRAR_VALORES_AUDITORIA",
            http_method="PUT",
            endpoint="/interface-configurations/show-audit-values",
            http_status=200,
            details={"enabled": payload.enabled},
        )
        return result
    finally:
        db_connection.close()


@router.put("/discount-quantity-input")
def save_discount_quantity_input_route(
    payload: DiscountQuantityInputPayload,
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        try:
            result = save_discount_quantity_input(
                db_connection, payload.mode, session["username"]
            )
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="interface_configuration_changed",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="INTERFACE_CONFIGURATION",
            resource_id="QUANTIDADE_GLOSA_INFORMADA",
            http_method="PUT",
            endpoint="/interface-configurations/discount-quantity-input",
            http_status=200,
            details={"mode": payload.mode},
        )
        return result
    finally:
        db_connection.close()


@router.put("/role-assignment-mode")
def save_role_assignment_mode_route(
    payload: RoleAssignmentModePayload,
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        try:
            result = save_role_assignment_mode(
                db_connection, payload.mode, session["username"]
            )
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="interface_configuration_changed",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="INTERFACE_CONFIGURATION",
            resource_id="PAPEL_DEFINIDO_POR",
            http_method="PUT",
            endpoint="/interface-configurations/role-assignment-mode",
            http_status=200,
            details={"mode": payload.mode},
        )
        return result
    finally:
        db_connection.close()


@router.put("/show-profile-switcher")
def save_show_profile_switcher_route(
    payload: ShowProfileSwitcherPayload,
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    db_connection = get_user_connection(connection, session)
    try:
        try:
            result = save_show_profile_switcher(
                db_connection, payload.enabled, session["username"]
            )
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="interface_configuration_changed",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="INTERFACE_CONFIGURATION",
            resource_id="MOSTRAR_TROCA_PERFIL",
            http_method="PUT",
            endpoint="/interface-configurations/show-profile-switcher",
            http_status=200,
            details={"enabled": payload.enabled},
        )
        return result
    finally:
        db_connection.close()
