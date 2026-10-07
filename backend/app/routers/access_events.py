"""Eventos explícitos de navegação enviados pela interface."""

from enum import Enum

from fastapi import APIRouter, Depends, Query, Response
from pydantic import BaseModel

from app.security.session import require_authenticated_connection
from app.services.audit_event_logging import record_audit_event

router = APIRouter(
    prefix="/access-events",
    tags=["Logs"],
    dependencies=[Depends(require_authenticated_connection)],
)


class ScreenCode(str, Enum):
    audit_list = "audit_list"
    audit_detail = "audit_detail"
    audit_account = "audit_account"
    audit_history = "audit_history"
    audit_messages = "audit_messages"
    internal_messages = "internal_messages"
    interchange_report = "interchange_report"
    interchange_doctors = "interchange_doctors"
    application_logs = "application_logs"
    profile_switcher = "profile_switcher"
    catalogs = "catalogs"
    group_classifications = "group_classifications"
    group_auditors = "group_auditors"
    profile_auditors = "profile_auditors"
    discount_reasons = "discount_reasons"
    release_reasons = "release_reasons"
    about = "about"


class ScreenOpenedPayload(BaseModel):
    screen_code: ScreenCode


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
