"""Agrega as rotas HTTP do domínio de itens faturados."""

from fastapi import APIRouter, Depends

from app.security.session import require_authenticated_connection
from app.routers.audit.items.billing_items_queries import router as queries_router
from app.routers.audit.items.billing_item_decision_routes import router as decisions_router
from app.routers.audit.items.billing_item_batch_routes import router as batches_router
from app.routers.audit.items.billing_item_participant_routes import router as participants_router
from app.routers.audit.items.billing_item_access_route_routes import router as access_routes_router

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)
router.include_router(queries_router)
router.include_router(decisions_router)
router.include_router(batches_router)
router.include_router(participants_router)
router.include_router(access_routes_router)
