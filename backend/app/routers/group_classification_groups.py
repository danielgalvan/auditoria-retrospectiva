"""Endpoints da associação de grupos às classificações de auditoria."""

from fastapi import APIRouter, Depends, HTTPException, Path, Query

from app.schemas.group_auditors import GroupAuditorBulkRolePayload, GroupAuditorRolePayload
from app.security.catalog_access import require_profile_catalog_access
from app.security.session import require_authenticated_connection
from app.services.group_auditors_data import (
    disable_group_auditor_role,
    get_groups_by_classification,
    remove_group_auditor_role,
    save_group_auditor_role,
    save_group_auditor_roles,
)
from app.services.user_connection import get_user_connection
from app.services.audit_event_logging import record_audit_event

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
    db_connection = get_user_connection(connection, session)
    try:
        return get_groups_by_classification(
            db_connection,
            classification_sequence,
            session.get("establishment", 1),
        )
    finally:
        db_connection.close()


@router.put("/{classification_sequence}/groups/bulk/role")
def save_group_roles_in_bulk(
    classification_sequence: int = Path(..., gt=0),
    payload: GroupAuditorBulkRolePayload = ...,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Aplica o mesmo papel aos grupos selecionados em uma única transação."""
    db_connection = get_user_connection(connection, session)
    establishment = session.get("establishment", 1)
    try:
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
            "roleName": {"G": "Gestão", "E": "Enfermagem", "M": "Médica"}[
                payload.role
            ],
            "establishment": establishment,
        }
    finally:
        db_connection.close()


@router.put("/{classification_sequence}/groups/{group_sequence}")
def save_group_role(
    classification_sequence: int = Path(..., gt=0),
    group_sequence: int = Path(..., gt=0),
    payload: GroupAuditorRolePayload = ...,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Cria ou altera o papel de um grupo ativo da classificação."""
    db_connection = get_user_connection(connection, session)
    establishment = session.get("establishment", 1)
    try:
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
            "roleName": {"G": "Gestão", "E": "Enfermagem", "M": "Médica"}[
                payload.role
            ],
            "configured": True,
            "establishment": establishment,
        }
    finally:
        db_connection.close()


@router.delete("/{classification_sequence}/groups/{group_sequence}")
def remove_group_role(
    classification_sequence: int = Path(..., gt=0),
    group_sequence: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Exclui fisicamente a configuração do papel do grupo."""
    db_connection = get_user_connection(connection, session)
    establishment = session.get("establishment", 1)
    try:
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
    finally:
        db_connection.close()
