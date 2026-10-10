"""Inicialização e configuração da aplicação FastAPI."""

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import api_router
from app.database.connection import close_connection_pools
from app.middleware.audit_request_outcomes import record_audit_request_outcomes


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
app.middleware("http")(record_audit_request_outcomes)
app.include_router(api_router)


@app.get("/")
def root():
    return {"message": "API de Auditorias Técnicas funcionando"}
