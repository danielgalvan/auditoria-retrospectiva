"""Consulta paginada dos eventos de auditoria persistidos no Oracle."""

import logging
from datetime import date
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query

from app.security.auditor_roles import has_management_role
from app.security.session import require_authenticated_connection
from app.services.auth.session.application_environment import get_audit_environment
from app.services.observability.audit_event_queries import query_audit_events
from app.services.auth.session.user_connection import managed_user_connection

router = APIRouter(
    prefix="/logs",
    tags=["Logs"],
    dependencies=[Depends(require_authenticated_connection)],
)

_LOGGER = logging.getLogger(__name__)
LogCategory = Literal["ACCESS", "CHANGE", "INTEGRATION", "ERROR", "PERFORMANCE"]
LogOutcome = Literal["STARTED", "SUCCEEDED", "FAILED", "PARTIAL", "DENIED"]


@router.get("/")
def list_audit_events(
    connection: str = Query(...),
    date_from: date = Query(...),
    date_to: date = Query(...),
    username: str | None = Query(default=None, max_length=100),
    profile_code: int | None = Query(default=None, ge=1),
    category: LogCategory | None = None,
    action: str | None = Query(default=None, max_length=60),
    outcome: LogOutcome | None = None,
    resource_type: str | None = Query(default=None, max_length=40),
    resource_id: str | None = Query(default=None, max_length=128),
    operation_id: str | None = Query(default=None, max_length=36),
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    session: dict = Depends(require_authenticated_connection),
):
    """Lista eventos somente para usuários com papel Gestão na sessão ativa."""
    if not has_management_role(session):
        raise HTTPException(
            status_code=403,
            detail="Apenas usuários com papel Gestão podem consultar os logs.",
        )
    establishment = _positive_integer(session.get("establishment"))
    if establishment is None:
        raise HTTPException(
            status_code=403,
            detail="A sessão não possui estabelecimento definido para consultar os logs.",
        )

    try:
        with managed_user_connection(connection, session) as db_connection:
            return query_audit_events(
                db_connection,
                date_from=date_from,
                date_to=date_to,
                username=username,
                profile_code=profile_code,
                establishment=establishment,
                environment=get_audit_environment(),
                category=category,
                action=action,
                outcome=outcome,
                resource_type=resource_type,
                resource_id=resource_id,
                operation_id=operation_id,
                offset=offset,
                limit=limit,
            )
    except HTTPException:
        raise
    except Exception as error:
        if "ORA-20011" in str(error):
            raise HTTPException(
                status_code=422,
                detail="A data final deve ser igual ou posterior à data inicial.",
            ) from error
        if "ORA-20016" in str(error):
            raise HTTPException(
                status_code=422,
                detail="O período de consulta não pode exceder 366 dias.",
            ) from error
        _LOGGER.warning(
            "Falha ao consultar eventos de auditoria Oracle: %s",
            type(error).__name__,
        )
        raise HTTPException(
            status_code=503,
            detail="Não foi possível consultar os eventos de auditoria.",
        ) from None


def _positive_integer(value: Any) -> int | None:
    if isinstance(value, bool):
        return None
    try:
        parsed = int(value)
    except (TypeError, ValueError):
        return None
    return parsed if parsed > 0 else None
