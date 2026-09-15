import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers.audits import router as audit_router
from app.routers.audit_history import router as audit_history_router
from app.routers.audit_messages import router as audit_messages_router
from app.routers.denial_reasons import router as denial_reasons_router
from app.routers.interchange_reports import router as interchange_reports_router
from app.routers.internal_audit_messages import router as internal_audit_messages_router
from app.routers.audit_observations import router as audit_observations_router
from app.models.audit_search import router as audit_search_router
from app.models.application_logs import router as application_logs_router
from app.models.performance_metrics import router as performance_metrics_router
from app.auth import router as auth_router
from app.database.connection import close_connection_pools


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
    allow_origin_regex=(r"http://(localhost|127\.0\.0\.1):\d+" if app_environment != "production" else None),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(audit_router)
app.include_router(audit_history_router)
app.include_router(audit_messages_router)
app.include_router(denial_reasons_router)
app.include_router(interchange_reports_router)
app.include_router(internal_audit_messages_router)
app.include_router(audit_observations_router)
app.include_router(audit_search_router)
app.include_router(application_logs_router)
app.include_router(performance_metrics_router)
app.include_router(auth_router)


@app.get("/")
def root():
    return {
        "message": "API de Auditorias Técnicas funcionando"
    }
