"""Endpoints da associação de grupos às classificações de auditoria."""

from fastapi import APIRouter, Depends, HTTPException, Path, Query

from app.models.audit.audit_roles import GROUP_AUDITOR_ROLE_NAMES
from app.schemas.admin.catalogs.group_auditors import GroupAuditorBulkRolePayload, GroupAuditorRolePayload
from app.schemas.admin.catalogs.group_auditors import GroupAuditorBulkResetPayload
from app.security.catalog_access import require_profile_catalog_access
from app.security.session import require_authenticated_connection
from app.services.admin.groups.group_auditors_data import (
    disable_group_auditor_role,
    get_groups_by_classification,
    remove_group_auditor_role,
    reset_group_auditor_roles,
    save_group_auditor_role,
    save_group_auditor_roles,
)
from app.services.auth.session.user_connection import managed_user_connection
from app.services.observability.audit_event_logging import record_audit_event

router = APIRouter(
    prefix="/group-classifications",
    tags=["Cadastros"],
    dependencies=[Depends(require_profile_catalog_access)],
)


@router.get("/{classification_sequence}/groups")
def get_groups_for_classification(
    classification_sequence: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Lista os grupos ativos configuráveis da classificação selecionada."""
    with managed_user_connection(connection, session) as db_connection:
        return get_groups_by_classification(
            db_connection,
            classification_sequence,
            session.get("establishment", 1),
        )


@router.put("/{classification_sequence}/groups/bulk/role")
def save_group_roles_in_bulk(
    classification_sequence: int = Path(..., gt=0),
    payload: GroupAuditorBulkRolePayload = ...,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Aplica o mesmo papel aos grupos selecionados em uma única transação."""
    with managed_user_connection(connection, session) as db_connection:
        establishment = session.get("establishment", 1)
        try:
            updated_count = save_group_auditor_roles(
                db_connection,
                classification_sequence,
                payload.group_sequences,
                establishment,
                payload.role,
                session["username"],
            )
        except ValueError as error:
            raise HTTPException(status_code=409, detail=str(error)) from error
        except LookupError as error:
            raise HTTPException(status_code=404, detail=str(error)) from error
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="catalog_bulk_changed",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="GROUP_ROLE",
            resource_id=classification_sequence,
            http_method="PUT",
            endpoint="/group-classifications/{classification_sequence}/groups/bulk/role",
            http_status=200,
            details={"affected_count": updated_count, "new_code": payload.role},
        )
        return {
            "classificationSequence": classification_sequence,
            "groupSequences": payload.group_sequences,
            "updatedCount": updated_count,
            "role": payload.role,
            "roleName": GROUP_AUDITOR_ROLE_NAMES[payload.role],
            "establishment": establishment,
        }


@router.delete("/{classification_sequence}/groups")
def reset_group_roles_in_bulk(
    classification_sequence: int = Path(..., gt=0),
    payload: GroupAuditorBulkResetPayload = ...,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Remove em lote os papéis selecionados e retorna os grupos a não configurados."""
    with managed_user_connection(connection, session) as db_connection:
        establishment = session.get("establishment", 1)
        try:
            updated_count = reset_group_auditor_roles(
                db_connection,
                classification_sequence,
                payload.group_sequences,
                establishment,
            )
        except LookupError as error:
            raise HTTPException(status_code=404, detail=str(error)) from error
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="catalog_bulk_changed",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="GROUP_ROLE",
            resource_id=classification_sequence,
            http_method="DELETE",
            endpoint="/group-classifications/{classification_sequence}/groups",
            http_status=200,
            details={"affected_count": updated_count, "new_code": "UNCONFIGURED"},
        )
        return {
            "classificationSequence": classification_sequence,
            "groupSequences": payload.group_sequences,
            "updatedCount": updated_count,
            "configured": False,
            "establishment": establishment,
        }


@router.put("/{classification_sequence}/groups/{group_sequence}")
def save_group_role(
    classification_sequence: int = Path(..., gt=0),
    group_sequence: int = Path(..., gt=0),
    payload: GroupAuditorRolePayload = ...,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Cria ou altera o papel de um grupo ativo da classificação."""
    with managed_user_connection(connection, session) as db_connection:
        establishment = session.get("establishment", 1)
        if payload.active:
            try:
                configuration_sequence = save_group_auditor_role(
                    db_connection,
                    classification_sequence,
                    group_sequence,
                    establishment,
                    payload.role,
                    session["username"],
                )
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
                resource_type="GROUP_ROLE",
                resource_id=group_sequence,
                http_method="PUT",
                endpoint="/group-classifications/{classification_sequence}/groups/{group_sequence}",
                http_status=200,
                details={"changed_fields": ["role", "active"], "new_code": payload.role},
            )
        else:
            try:
                disable_group_auditor_role(
                    db_connection,
                    classification_sequence,
                    group_sequence,
                    establishment,
                    session["username"],
                )
            except LookupError as error:
                raise HTTPException(status_code=404, detail=str(error)) from error
            record_audit_event(
                connection,
                session,
                category="CHANGE",
                action="catalog_record_changed",
                outcome="SUCCEEDED",
                source="BACKEND",
                resource_type="GROUP_ROLE",
                resource_id=group_sequence,
                http_method="PUT",
                endpoint="/group-classifications/{classification_sequence}/groups/{group_sequence}",
                http_status=200,
                details={"changed_fields": ["active"], "new_code": "INACTIVE"},
            )
            return {
                "classificationSequence": classification_sequence,
                "groupSequence": group_sequence,
                "active": False,
                "establishment": establishment,
            }
        return {
            "configurationSequence": configuration_sequence,
            "classificationSequence": classification_sequence,
            "groupSequence": group_sequence,
            "role": payload.role,
            "roleName": GROUP_AUDITOR_ROLE_NAMES[payload.role],
            "configured": True,
            "establishment": establishment,
        }


@router.delete("/{classification_sequence}/groups/{group_sequence}")
def remove_group_role(
    classification_sequence: int = Path(..., gt=0),
    group_sequence: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Exclui fisicamente a configuração do papel do grupo."""
    with managed_user_connection(connection, session) as db_connection:
        establishment = session.get("establishment", 1)
        try:
            remove_group_auditor_role(
                db_connection,
                classification_sequence,
                group_sequence,
                establishment,
            )
        except LookupError as error:
            raise HTTPException(status_code=404, detail=str(error)) from error
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="catalog_record_changed",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="GROUP_ROLE",
            resource_id=group_sequence,
            http_method="DELETE",
            endpoint="/group-classifications/{classification_sequence}/groups/{group_sequence}",
            http_status=200,
            details={"changed_fields": ["role"]},
        )
        return {
            "removed": True,
            "classificationSequence": classification_sequence,
            "groupSequence": group_sequence,
            "establishment": establishment,
        }
