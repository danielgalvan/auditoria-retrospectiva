import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.models.audit import router as audit_router
from app.models.audit_search import router as audit_search_router
from app.models.application_logs import router as application_logs_router
from app.auth import router as auth_router


app = FastAPI(
    title="Auditorias Técnicas API",
    version="1.0.0"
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
app.include_router(audit_search_router)
app.include_router(application_logs_router)
app.include_router(auth_router)


@app.get("/")
def root():
    return {
        "message": "API de Auditorias Técnicas funcionando"
    }
