from fastapi import APIRouter, Query

from app.database.connection import get_connection
from app.models.mock import audits


router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"]
)


@router.get("/")
def get_audits(
    connection: str = Query(...)
):
    db_connection = None

    try:
        db_connection = get_connection(connection)

        return audits

    finally:
        if db_connection:
            db_connection.close()