"""Endpoints de consulta e gravação das preferências da tabela de auditorias."""

from fastapi import APIRouter, Depends, HTTPException, Path, Query

from app.schemas.audit.audit_table_preferences import (
    AuditTablePreferencePayload,
    PreferenceContext,
    PreferenceScope,
    PreferenceSource,
    PreferenceType,
)
from app.security.session import require_authenticated_connection
from app.services.audit.preferences.audit_table_preferences import (
    PreferenceNotFoundError,
    delete_audit_table_preference,
    resolve_audit_table_preference,
    save_audit_table_preference,
)
from app.services.auth.session.user_connection import get_user_connection

router = APIRouter(
    prefix="/audit-table-preferences",
    tags=["Preferências"],
    dependencies=[Depends(require_authenticated_connection)],
)


@router.get("/{preference_type}")
def get_audit_table_preference(
    preference_type: PreferenceType = Path(...),
    connection: str = Query(...),
    source: PreferenceSource = Query("auto"),
    context: PreferenceContext = Query("audit_list"),
    session: dict = Depends(require_authenticated_connection),
):
    """Carrega pela origem escolhida ou pela precedência automática."""
    db_connection = get_user_connection(connection, session)
    try:
        try:
            return resolve_audit_table_preference(
                db_connection,
                session,
                preference_type,
                source,
                context,
            )
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
    finally:
        db_connection.close()


@router.put("/{preference_type}/{target_scope}")
def put_audit_table_preference(
    payload: AuditTablePreferencePayload,
    preference_type: PreferenceType = Path(...),
    target_scope: PreferenceScope = Path(...),
    connection: str = Query(...),
    context: PreferenceContext = Query("audit_list"),
    session: dict = Depends(require_authenticated_connection),
):
    """Cria ou sobrescreve no destino, independente da origem carregada."""
    db_connection = get_user_connection(connection, session)
    try:
        try:
            return save_audit_table_preference(
                db_connection,
                session,
                preference_type,
                target_scope,
                payload.preference,
                context,
            )
        except LookupError as error:
            raise HTTPException(status_code=409, detail=str(error)) from error
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
    finally:
        db_connection.close()


@router.delete("/{preference_type}/{target_scope}")
def delete_audit_table_preference_route(
    preference_type: PreferenceType = Path(...),
    target_scope: PreferenceScope = Path(...),
    connection: str = Query(...),
    context: PreferenceContext = Query("audit_list"),
    ignore_missing: bool = Query(False),
    session: dict = Depends(require_authenticated_connection),
):
    """Remove somente o escopo selecionado e devolve a preferência seguinte."""
    db_connection = get_user_connection(connection, session)
    try:
        try:
            return delete_audit_table_preference(
                db_connection,
                session,
                preference_type,
                target_scope,
                context,
                ignore_missing,
            )
        except PreferenceNotFoundError as error:
            raise HTTPException(status_code=404, detail=str(error)) from error
        except LookupError as error:
            raise HTTPException(status_code=409, detail=str(error)) from error
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
    finally:
        db_connection.close()
