"""Agrupa as rotas do cadastro de ocorrências por responsabilidade."""

from fastapi import APIRouter, Depends

from app.routers.admin.catalogs.occurrence_attachments import router as attachments_router
from app.routers.admin.catalogs.occurrence_catalog import router as catalog_router
from app.routers.admin.catalogs.occurrence_protocol_information import (
    router as protocol_information_router,
)
from app.security.catalog_access import require_profile_catalog_access

router = APIRouter(
    prefix="/occurrence-catalogs",
    tags=["Cadastros"],
    dependencies=[Depends(require_profile_catalog_access)],
)
router.include_router(attachments_router)
router.include_router(catalog_router)
router.include_router(protocol_information_router)
