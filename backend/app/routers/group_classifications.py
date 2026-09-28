"""Endpoints do cadastro de classificações de grupos de auditoria."""

from fastapi import APIRouter, Depends, HTTPException, Path, Query

from app.schemas.group_auditors import (
    GroupAuditorBulkRolePayload,
    GroupAuditorRolePayload,
    GroupClassificationStatusPayload,
)
from app.security.catalog_access import require_profile_catalog_access
from app.security.session import require_authenticated_connection
from app.services.group_auditors_data import (
    disable_group_auditor_role,
    get_groups_by_classification,
    remove_group_auditor_role,
    save_group_auditor_role,
    save_group_auditor_roles,
)
from app.services.group_classifications_data import (
    delete_group_classification,
    disable_group_classification,
    enable_group_classification,
    get_configured_group_classifications,
    get_group_classification_catalog,
)
from app.services.user_connection import get_user_connection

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
        return {
            "removed": True,
            "classificationSequence": classification_sequence,
            "groupsRemoved": groups_removed,
            "establishment": establishment,
        }
    finally:
        db_connection.close()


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
        return {
            "removed": True,
            "classificationSequence": classification_sequence,
            "groupSequence": group_sequence,
            "establishment": establishment,
        }
    finally:
        db_connection.close()
