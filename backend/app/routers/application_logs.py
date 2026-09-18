"""Endpoints de consulta aos logs operacionais."""

from typing import Literal

from fastapi import APIRouter, Depends, Query

from app.security.session import require_authenticated_connection
from app.services.application_logs import clear_logs, get_logs

router = APIRouter(
    prefix="/logs",
    tags=["Logs"],
    dependencies=[Depends(require_authenticated_connection)],
)


@router.get("/")
def list_application_logs(
    connection: str = Query(...),
    category: Literal["error", "change", "query", "procedure", "access"] | None = None,
    limit: int = Query(default=100, ge=1, le=500),
):
    return get_logs(category=category, limit=limit)


@router.delete("/")
def clear_application_logs(
    connection: str = Query(...),
    category: Literal["error", "change", "query", "procedure", "access"] | None = None,
):
    return {"removedCount": clear_logs(category=category)}
