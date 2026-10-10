"""Endpoints de observabilidade de desempenho."""

from fastapi import APIRouter, Depends, HTTPException, Query

from app.security.session import require_authenticated_connection
from app.services.observability.performance_metrics import (
    EndpointMetricsUnavailableError,
    get_endpoint_metrics_summary,
)
from app.services.auth.session.user_connection import get_user_connection

router = APIRouter(
    prefix="/metrics",
    tags=["Métricas"],
    dependencies=[Depends(require_authenticated_connection)],
)


@router.get("/endpoints")
def list_endpoint_metrics(
    connection: str = Query(...),
    hours: int = Query(default=24, ge=1, le=24 * 31),
    endpoint: str | None = Query(default=None, max_length=120),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        try:
            return get_endpoint_metrics_summary(db_connection, hours, endpoint)
        except EndpointMetricsUnavailableError as error:
            raise HTTPException(status_code=503, detail=str(error)) from error
    finally:
        db_connection.close()
