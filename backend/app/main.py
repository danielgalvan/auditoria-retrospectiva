from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.models.audit import router as audit_router
from app.auth import router as auth_router


app = FastAPI(
    title="Auditorias Técnicas API",
    version="1.0.0"
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1):\d+",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(audit_router)
app.include_router(auth_router)


@app.get("/")
def root():
    return {
        "message": "API de Auditorias Técnicas funcionando"
    }
