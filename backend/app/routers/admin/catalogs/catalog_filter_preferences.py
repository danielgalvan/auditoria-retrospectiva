"""Endpoints dos filtros pessoais das telas de Cadastros."""

from fastapi import APIRouter, Depends, HTTPException, Path, Query

from app.schemas.admin.catalogs.catalog_filter_preferences import (
    CatalogFilterContext,
    CatalogFilterPreferencePayload,
)
from app.security.session import require_authenticated_connection
from app.services.admin.catalogs.catalog_filter_preferences import (
    get_catalog_filter_preference,
    save_catalog_filter_preference,
)
from app.services.auth.session.user_connection import get_user_connection

router = APIRouter(
    prefix="/catalog-filter-preferences",
    tags=["Cadastros"],
    dependencies=[Depends(require_authenticated_connection)],
)


@router.get("/{context}")
def get_catalog_filter_preference_route(
    context: CatalogFilterContext = Path(...),
    connection: str = Query(...),
    classification_sequence: int | None = Query(default=None),
    session: dict = Depends(require_authenticated_connection),
):
    """Carrega filtros pessoais; grupos exige a classificação consultada."""
    db_connection = get_user_connection(connection, session)
    try:
        try:
            return get_catalog_filter_preference(
                db_connection, session, context, classification_sequence
            )
        except LookupError as error:
            raise HTTPException(status_code=409, detail=str(error)) from error
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
    finally:
        db_connection.close()


@router.put("/{context}")
def save_catalog_filter_preference_route(
    payload: CatalogFilterPreferencePayload,
    context: CatalogFilterContext = Path(...),
    connection: str = Query(...),
    classification_sequence: int | None = Query(default=None),
    session: dict = Depends(require_authenticated_connection),
):
    """Salva automaticamente os filtros para o usuário da sessão."""
    db_connection = get_user_connection(connection, session)
    try:
        try:
            return save_catalog_filter_preference(
                db_connection,
                session,
                context,
                payload.filters,
                classification_sequence,
            )
        except LookupError as error:
            raise HTTPException(status_code=409, detail=str(error)) from error
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
    finally:
        db_connection.close()
