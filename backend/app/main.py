"""Inicialização e configuração da aplicação FastAPI."""

import asyncio
import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.api.router import api_router
from app.database.connection import close_connection_pools
from app.errors.http import sanitize_http_error_detail
from app.middleware.audit_request_outcomes import record_audit_request_outcomes
from app.services.audit.workflow.audit_access_logging import (
    ACCESS_SWEEP_INTERVAL_SECONDS,
    expire_stale_audit_accesses,
)

logger = logging.getLogger(__name__)


async def _sweep_audit_accesses() -> None:
    while True:
        await asyncio.sleep(ACCESS_SWEEP_INTERVAL_SECONDS)
        try:
            await asyncio.to_thread(expire_stale_audit_accesses)
        except Exception:
            logger.exception("Falha ao encerrar acessos inativos às análises.")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    sweeper = asyncio.create_task(_sweep_audit_accesses())
    try:
        yield
    finally:
        sweeper.cancel()
        try:
            await sweeper
        except asyncio.CancelledError:
            pass
        close_connection_pools()


app = FastAPI(
    title="Auditorias Técnicas API",
    version="1.0.0",
    lifespan=lifespan,
)


@app.exception_handler(StarletteHTTPException)
async def handle_http_exception(_request: Request, error: StarletteHTTPException):
    return JSONResponse(
        status_code=error.status_code,
        content={"detail": sanitize_http_error_detail(error.detail)},
        headers=error.headers,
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
app.middleware("http")(record_audit_request_outcomes)
app.include_router(api_router)


@app.get("/")
def root():
    return {"message": "API de Auditorias Técnicas funcionando"}


@app.get("/health")
def health_check():
    return {"status": "ok"}
