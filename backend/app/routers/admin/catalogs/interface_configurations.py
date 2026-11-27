"""Endpoints das configurações globais da interface."""

from fastapi import APIRouter, Depends, HTTPException, Query

from app.schemas.admin.catalogs.interface_configurations import (
    DefaultReleaseMotivePayload,
    DefaultGlosaMotivePayload,
    HonorariaExpenseTypePayload,
    DiscountQuantityInputPayload,
    ShowProfileSwitcherPayload,
    ShowAuditValuesPayload,
)
from app.security.catalog_access import require_profile_catalog_access
from app.security.session import require_authenticated_connection
from app.services.admin.catalogs.interface_configurations import (
    save_discount_quantity_input,
    get_interface_configurations,
    save_show_profile_switcher,
    save_show_audit_values,
    save_default_release_motive,
    save_default_glosa_motive,
    save_default_second_consultation_glosa_motive,
    save_default_second_consultation_release_motive,
    get_honoraria_revenue_groups,
    save_honoraria_expense_type,
)
from app.services.audit.occurrences.audit_discount_reasons_data import (
    get_audit_discount_reasons,
)
from app.services.auth.session.user_connection import managed_user_connection
from app.services.observability.audit_event_logging import record_audit_event

router = APIRouter(prefix="/interface-configurations", tags=["Cadastros"])


@router.get("")
def get_interface_configurations_route(
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    with managed_user_connection(connection, session) as db_connection:
        return get_interface_configurations(db_connection)


@router.get("/honoraria-revenue-groups")
def get_honoraria_revenue_groups_route(
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    with managed_user_connection(connection, session) as db_connection:
        return {"items": get_honoraria_revenue_groups(db_connection)}


@router.put("/honoraria-expense-type")
def save_honoraria_expense_type_route(
    payload: HonorariaExpenseTypePayload,
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    with managed_user_connection(connection, session) as db_connection:
        try:
            result = save_honoraria_expense_type(
                db_connection, payload.revenue_group_id, session["username"]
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
            resource_id="GRUPO_RECEITA_HONORARIOS",
            http_method="PUT",
            endpoint="/interface-configurations/honoraria-expense-type",
            http_status=200,
            details={"revenue_group_id": payload.revenue_group_id},
        )
        return result


@router.put("/show-audit-values")
def save_show_audit_values_route(
    payload: ShowAuditValuesPayload,
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    with managed_user_connection(connection, session) as db_connection:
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


@router.put("/discount-quantity-input")
def save_discount_quantity_input_route(
    payload: DiscountQuantityInputPayload,
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    with managed_user_connection(connection, session) as db_connection:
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


@router.put("/show-profile-switcher")
def save_show_profile_switcher_route(
    payload: ShowProfileSwitcherPayload,
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    with managed_user_connection(connection, session) as db_connection:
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


@router.put("/default-release-motive")
def save_default_release_motive_route(
    payload: DefaultReleaseMotivePayload,
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    return _save_default_motive_route(
        payload.motive_id,
        "S",
        "MOTIVO_PADRAO_LIBERACAO_ITEM",
        "/interface-configurations/default-release-motive",
        save_default_release_motive,
        connection,
        session,
    )


@router.put("/default-glosa-motive")
def save_default_glosa_motive_route(
    payload: DefaultGlosaMotivePayload,
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    return _save_default_motive_route(
        payload.motive_id,
        "N",
        "MOTIVO_PADRAO_GLOSA_ITEM",
        "/interface-configurations/default-glosa-motive",
        save_default_glosa_motive,
        connection,
        session,
    )


@router.put("/default-second-consultation-glosa-motive")
def save_default_second_consultation_glosa_motive_route(
    payload: DefaultGlosaMotivePayload,
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    return _save_default_motive_route(
        payload.motive_id,
        "N",
        "MOTIVO_PADRAO_GLOSA_SEGUNDA_CONSULTA",
        "/interface-configurations/default-second-consultation-glosa-motive",
        save_default_second_consultation_glosa_motive,
        connection,
        session,
    )


@router.put("/default-second-consultation-release-motive")
def save_default_second_consultation_release_motive_route(
    payload: DefaultReleaseMotivePayload,
    connection: str = Query(...),
    session: dict = Depends(require_profile_catalog_access),
):
    return _save_default_motive_route(
        payload.motive_id,
        "S",
        "MOTIVO_PADRAO_LIBERACAO_SEGUNDA_CONSULTA",
        "/interface-configurations/default-second-consultation-release-motive",
        save_default_second_consultation_release_motive,
        connection,
        session,
    )


def _save_default_motive_route(
    motive_id: int,
    motive_type: str,
    resource_id: str,
    endpoint: str,
    save_function,
    connection: str,
    session: dict,
):
    with managed_user_connection(connection, session) as db_connection:
        try:
            available_reasons = get_audit_discount_reasons(
                db_connection,
                int(session.get("establishment", 1)),
                motive_type=motive_type,
            )
            selected_reason = next(
                (reason for reason in available_reasons if reason["id"] == str(motive_id)),
                None,
            )
            if selected_reason is None:
                raise HTTPException(
                    status_code=422,
                    detail=(
                        "O motivo padrão precisa estar ativo e habilitado para "
                        f"{'liberação' if motive_type == 'S' else 'glosa'}."
                    ),
                )
            if selected_reason["requiresOpinion"] and not (
                selected_reason.get("opinion") or ""
            ).strip():
                raise HTTPException(
                    status_code=422,
                    detail="O motivo exige parecer, mas não possui parecer padrão cadastrado.",
                )
            result = save_function(db_connection, motive_id, session["username"])
            record_audit_event(
                connection,
                session,
                category="CHANGE",
                action="interface_configuration_changed",
                outcome="SUCCEEDED",
                source="BACKEND",
                resource_type="INTERFACE_CONFIGURATION",
                resource_id=resource_id,
                http_method="PUT",
                endpoint=endpoint,
                http_status=200,
                details={"motive_id": motive_id},
            )
            return result
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
