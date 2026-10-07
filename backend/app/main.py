import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from starlette.concurrency import run_in_threadpool

from app.routers.audit_history import router as audit_history_router
from app.routers.audit_messages_commands import router as audit_messages_commands_router
from app.routers.audit_messages_query import router as audit_messages_query_router
from app.routers.audit_message_catalogs import router as audit_message_catalogs_router
from app.routers.interchange_reports import router as interchange_reports_router
from app.routers.interchange_catalogs import router as interchange_catalogs_router
from app.routers.interchange_doctors import router as interchange_doctors_router
from app.routers.internal_audit_messages import router as internal_audit_messages_router
from app.routers.group_classifications import router as group_classifications_router
from app.routers.group_classification_groups import router as group_classification_groups_router
from app.routers.profile_auditors import router as profile_auditors_router
from app.routers.profile_switching import router as profile_switching_router
from app.routers.audit_observations import router as audit_observations_router
from app.routers.audit_search import router as audit_search_router
from app.routers.billing_items import router as billing_items_router
from app.routers.billing_item_checks import router as billing_item_checks_router
from app.routers.audit_workflow import router as audit_workflow_router
from app.routers.audit_assumption_workflow import (
    router as audit_assumption_workflow_router,
)
from app.routers.audit_account import router as audit_account_router
from app.routers.audit_cid_honoraria import router as audit_cid_honoraria_router
from app.routers.audit_authorizations import router as audit_authorizations_router
from app.routers.audit_discount_reasons import router as audit_discount_reasons_router
from app.routers.discount_reasons import router as discount_reasons_router
from app.routers.audit_occurrences import router as audit_occurrences_router
from app.routers.audit_protocol import router as audit_protocol_router
from app.routers.audit_attachments import router as audit_attachments_router
from app.routers.audit_editability import router as audit_editability_router
from app.routers.audit_listing import router as audit_listing_router
from app.routers.audit_table_preferences import router as audit_table_preferences_router
from app.routers.catalog_filter_preferences import (
    router as catalog_filter_preferences_router,
)
from app.routers.audit_context import router as audit_context_router
from app.routers.responsible_groups import router as responsible_groups_router
from app.routers.audit_forwarding import router as audit_forwarding_router
from app.routers.application_logs import router as application_logs_router
from app.routers.access_events import router as access_events_router
from app.routers.performance_metrics import router as performance_metrics_router
from app.routers.auth import router as auth_router
from app.database.connection import close_connection_pools
from app.security.session import SESSION_COOKIE, get_session_data
from app.services.audit_event_logging import audit_operation, record_audit_event


@asynccontextmanager
async def lifespan(_app: FastAPI):
    yield
    close_connection_pools()


app = FastAPI(
    title="Auditorias Técnicas API",
    version="1.0.0",
    lifespan=lifespan,
)


app_environment = os.getenv("APP_ENV", "development").lower()
allowed_origins = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
]

if app_environment != "production":
    allowed_origins.extend(["http://localhost:5173", "http://127.0.0.1:5173"])

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=(
        r"http://(localhost|127\.0\.0\.1):\d+"
        if app_environment != "production"
        else None
    ),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def record_audit_request_outcomes(request: Request, call_next):
    """Correlaciona eventos por request e registra recusas/falhas HTTP relevantes."""
    with audit_operation():
        session = get_session_data(request.cookies.get(SESSION_COOKIE))

        async def record_failure(category, action, status_code, stage, summary):
            if not session:
                return
            route = request.scope.get("route")
            await run_in_threadpool(
                record_audit_event,
                session.get("connection", ""),
                session,
                category=category,
                action=action,
                outcome="DENIED" if status_code == 403 else "FAILED",
                source="BACKEND",
                resource_type="ENDPOINT",
                http_method=request.method,
                endpoint=getattr(route, "path", request.url.path),
                http_status=status_code,
                error_code=f"HTTP_{status_code}",
                error_stage=stage,
                error_summary=summary,
            )

        try:
            response = await call_next(request)
        except Exception:
            await record_failure(
                "ERROR",
                "operation_failed",
                500,
                "api",
                "Falha ao processar a solicitação.",
            )
            raise

        if session and (
            response.status_code == 403 or response.status_code >= 500
        ):
            is_denied = response.status_code == 403
            is_integration_failure = response.status_code == 502
            await record_failure(
                "ACCESS"
                if is_denied
                else "INTEGRATION"
                if is_integration_failure
                else "ERROR",
                "access_denied"
                if is_denied
                else "integration_failed"
                if is_integration_failure
                else "operation_failed",
                response.status_code,
                "authorization"
                if is_denied
                else "integration"
                if is_integration_failure
                else "api",
                "Acesso negado para esta operação."
                if is_denied
                else "Falha durante uma integração."
                if is_integration_failure
                else "Falha ao processar a solicitação.",
            )
        return response


app.include_router(audit_listing_router)
app.include_router(audit_table_preferences_router)
app.include_router(catalog_filter_preferences_router)
app.include_router(audit_context_router)
app.include_router(responsible_groups_router)
app.include_router(audit_forwarding_router)
app.include_router(audit_history_router)
app.include_router(audit_messages_query_router)
app.include_router(audit_messages_commands_router)
app.include_router(audit_message_catalogs_router)
app.include_router(interchange_reports_router)
app.include_router(interchange_catalogs_router)
app.include_router(interchange_doctors_router)
app.include_router(internal_audit_messages_router)
app.include_router(group_classifications_router)
app.include_router(group_classification_groups_router)
app.include_router(profile_auditors_router)
app.include_router(profile_switching_router)
app.include_router(audit_observations_router)
app.include_router(audit_search_router)
app.include_router(billing_items_router)
app.include_router(billing_item_checks_router)
app.include_router(audit_workflow_router)
app.include_router(audit_assumption_workflow_router)
app.include_router(audit_account_router)
app.include_router(audit_cid_honoraria_router)
app.include_router(audit_discount_reasons_router)
app.include_router(discount_reasons_router)
app.include_router(audit_authorizations_router)
app.include_router(audit_occurrences_router)
app.include_router(audit_protocol_router)
app.include_router(audit_attachments_router)
app.include_router(audit_editability_router)
app.include_router(application_logs_router)
app.include_router(access_events_router)
app.include_router(performance_metrics_router)
app.include_router(auth_router)


@app.get("/")
def root():
    return {"message": "API de Auditorias Técnicas funcionando"}
