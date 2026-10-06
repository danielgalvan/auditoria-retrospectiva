"""Consulta paginada dos eventos de auditoria persistidos no Oracle."""

import logging
import os
import re
from datetime import date
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query

from app.security.session import require_authenticated_connection
from app.services.audit_event_queries import query_audit_events
from app.services.user_connection import get_user_connection

router = APIRouter(
    prefix="/logs",
    tags=["Logs"],
    dependencies=[Depends(require_authenticated_connection)],
)

_LOGGER = logging.getLogger(__name__)
LogCategory = Literal["ACCESS", "CHANGE", "INTEGRATION", "ERROR", "PERFORMANCE"]
LogOutcome = Literal["STARTED", "SUCCEEDED", "FAILED", "PARTIAL", "DENIED"]


def _current_environment() -> str:
    environment = os.getenv("APP_ENV", "development").strip().upper()
    return (
        environment
        if re.fullmatch(r"[A-Z0-9_-]{1,40}", environment)
        else "DEVELOPMENT"
    )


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
    """Lista eventos do ambiente e estabelecimento da sessão, somente para Gestão."""
    if str(session.get("profile_role") or "").strip().upper() != "G":
        raise HTTPException(
            status_code=403,
            detail="Apenas perfis de Gestão podem consultar os logs.",
        )
    if date_to < date_from:
        raise HTTPException(
            status_code=422,
            detail="A data final deve ser igual ou posterior à data inicial.",
        )
    if (date_to - date_from).days > 365:
        raise HTTPException(
            status_code=422,
            detail="O período de consulta não pode exceder 366 dias.",
        )
    establishment = _positive_integer(session.get("establishment"))
    if establishment is None:
        raise HTTPException(
            status_code=403,
            detail="A sessão não possui estabelecimento definido para consultar os logs.",
        )

    db_connection = None
    try:
        db_connection = get_user_connection(connection, session)
        return query_audit_events(
            db_connection,
            date_from=date_from,
            date_to=date_to,
            username=username,
            profile_code=profile_code,
            establishment=establishment,
            environment=_current_environment(),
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
        _LOGGER.warning(
            "Falha ao consultar eventos de auditoria Oracle: %s",
            type(error).__name__,
        )
        raise HTTPException(
            status_code=503,
            detail="Não foi possível consultar os eventos de auditoria.",
        ) from None
    finally:
        if db_connection is not None:
            db_connection.close()


def _positive_integer(value: Any) -> int | None:
    try:
        parsed = int(value)
    except (TypeError, ValueError):
        return None
    return parsed if parsed > 0 else None
