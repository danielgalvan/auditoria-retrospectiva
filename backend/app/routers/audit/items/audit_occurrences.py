"""Agrega consulta e decisões de glosas/ocorrências da auditoria."""

from fastapi import APIRouter, Depends

from app.security.session import require_authenticated_connection
from app.routers.audit.items.audit_occurrences_queries import router as queries_router
from app.routers.audit.items.audit_occurrences_actions import router as actions_router

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)
router.include_router(queries_router)
router.include_router(actions_router)
