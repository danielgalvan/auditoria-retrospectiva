"""Eventos explícitos de navegação enviados pela interface."""

from fastapi import APIRouter, Depends, Query, Response

from app.schemas.access_events import ScreenOpenedPayload
from app.security.session import require_authenticated_connection
from app.services.observability.audit_event_logging import record_audit_event

router = APIRouter(
    prefix="/access-events",
    tags=["Logs"],
    dependencies=[Depends(require_authenticated_connection)],
)


@router.post("/screen-opened", status_code=204)
def record_screen_opened(
    payload: ScreenOpenedPayload,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Registra navegação explícita sem registrar parâmetros ou URL dinâmica."""
    record_audit_event(
        connection,
        session,
        category="ACCESS",
        action="screen_opened",
        outcome="SUCCEEDED",
        source="FRONTEND",
        resource_type="SCREEN",
        resource_id=payload.screen_code.value,
        http_method="POST",
        endpoint="/access-events/screen-opened",
        http_status=204,
    )
    return Response(status_code=204)
