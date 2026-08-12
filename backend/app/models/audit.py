from fastapi import APIRouter
from app.models.mock import audits

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"]
)


@router.get("/")
def get_audits():
    return audits