"""Endpoints do cadastro de classificações de grupos de auditoria."""

from fastapi import APIRouter, Depends, HTTPException, Path, Query

from app.schemas.admin.catalogs.group_auditors import (
    GroupClassificationStatusPayload,
)
from app.security.catalog_access import require_profile_catalog_access
from app.security.session import require_authenticated_connection
from app.services.admin.groups.group_classifications_data import (
    delete_group_classification,
    disable_group_classification,
    enable_group_classification,
    get_configured_group_classifications,
    get_group_classification_catalog,
)
from app.services.auth.session.user_connection import get_user_connection
from app.services.observability.audit_event_logging import record_audit_event

router = APIRouter(
    prefix="/group-classifications",
    tags=["Cadastros"],
    dependencies=[Depends(require_profile_catalog_access)],
)


@router.get("/catalog")
def get_group_classification_catalog_data(
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Retorna o catálogo ativo e informa as classificações já habilitadas."""
    db_connection = get_user_connection(connection, session)
    try:
        return get_group_classification_catalog(
            db_connection, session.get("establishment", 1)
        )
    finally:
        db_connection.close()


@router.get("")
def get_configured_group_classifications_data(
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Retorna somente as classificações configuradas no estabelecimento atual."""
    db_connection = get_user_connection(connection, session)
    try:
        return get_configured_group_classifications(
            db_connection, session.get("establishment", 1)
        )
    finally:
        db_connection.close()


@router.post("/{classification_sequence}")
def add_group_classification(
    classification_sequence: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Habilita ou reativa uma classificação ativa do catálogo Tasy."""
    db_connection = get_user_connection(connection, session)
    establishment = session.get("establishment", 1)
    try:
        try:
            configuration_sequence = enable_group_classification(
                db_connection,
                classification_sequence,
                establishment,
                session["username"],
            )
        except ValueError as error:
            raise HTTPException(status_code=404, detail=str(error)) from error
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="catalog_record_changed",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="GROUP_CLASSIFICATION",
            resource_id=classification_sequence,
            http_method="POST",
            endpoint="/group-classifications/{classification_sequence}",
            http_status=200,
            details={"changed_fields": ["active"]},
        )
        return {
            "configurationSequence": configuration_sequence,
            "classificationSequence": classification_sequence,
            "establishment": establishment,
            "enabled": True,
        }
    finally:
        db_connection.close()


@router.put("/{classification_sequence}")
def update_group_classification_status(
    classification_sequence: int = Path(..., gt=0),
    payload: GroupClassificationStatusPayload = ...,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Ativa ou inativa uma classificação sem remover o histórico."""
    db_connection = get_user_connection(connection, session)
    establishment = session.get("establishment", 1)
    try:
        if payload.active:
            try:
                configuration_sequence = enable_group_classification(
                    db_connection,
                    classification_sequence,
                    establishment,
                    session["username"],
                )
            except ValueError as error:
                raise HTTPException(status_code=404, detail=str(error)) from error
        else:
            try:
                disable_group_classification(
                    db_connection,
                    classification_sequence,
                    establishment,
                    session["username"],
                )
            except ValueError as error:
                raise HTTPException(status_code=404, detail=str(error)) from error
            configuration_sequence = None
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="catalog_record_changed",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="GROUP_CLASSIFICATION",
            resource_id=classification_sequence,
            http_method="PUT",
            endpoint="/group-classifications/{classification_sequence}",
            http_status=200,
            details={
                "changed_fields": ["active"],
                "new_code": "ACTIVE" if payload.active else "INACTIVE",
            },
        )
        return {
            "configurationSequence": configuration_sequence,
            "active": payload.active,
            "classificationSequence": classification_sequence,
            "establishment": establishment,
        }
    finally:
        db_connection.close()


@router.delete("/{classification_sequence}")
def remove_group_classification(
    classification_sequence: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Exclui a classificação e os papéis de todos os grupos vinculados."""
    db_connection = get_user_connection(connection, session)
    establishment = session.get("establishment", 1)
    try:
        try:
            groups_removed = delete_group_classification(
                db_connection, classification_sequence, establishment
            )
        except ValueError as error:
            raise HTTPException(status_code=404, detail=str(error)) from error
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="catalog_record_changed",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="GROUP_CLASSIFICATION",
            resource_id=classification_sequence,
            http_method="DELETE",
            endpoint="/group-classifications/{classification_sequence}",
            http_status=200,
            details={
                "affected_count": groups_removed,
                "changed_fields": ["classification", "group_roles"],
            },
        )
        return {
            "removed": True,
            "classificationSequence": classification_sequence,
            "groupsRemoved": groups_removed,
            "establishment": establishment,
        }
    finally:
        db_connection.close()
