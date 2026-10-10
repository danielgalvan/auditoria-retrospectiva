"""Registro das rotas de leitura e comando das mensagens internas."""

from fastapi import APIRouter, Depends

from app.routers.messages.internal.internal_audit_messages_commands import router as commands_router
from app.routers.messages.internal.internal_audit_messages_queries import router as queries_router
from app.security.session import require_authenticated_connection

router = APIRouter(
    prefix="/analyses",
    tags=["Análises"],
    dependencies=[Depends(require_authenticated_connection)],
)
router.include_router(queries_router)
router.include_router(commands_router)
