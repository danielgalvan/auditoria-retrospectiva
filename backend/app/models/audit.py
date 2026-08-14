# ================================================================
# IMPLEMENTAÇÃO ORIGINAL - CONEXÃO COM BANCO
# ================================================================

# from fastapi import APIRouter, Query
#
# from app.database.connection import get_connection
# from app.models.billing_items import get_billing_items
# from app.models.mock import audits
#
#
# router = APIRouter(
#     prefix="/audits",
#     tags=["Auditorias"]
# )
#
#
# @router.get("/")
# def get_audits(
#     connection: str = Query(...)
# ):
#     db_connection = None
#
#     try:
#         db_connection = get_connection(connection)
#
#         return audits
#
#     finally:
#         if db_connection:
#             db_connection.close()
#
#
# @router.get("/{audit_number}/billing-items")
# def get_audit_billing_items(
#     audit_number: int,
#     connection: str = Query(...)
# ):
#     db_connection = None
#
#     try:
#         db_connection = get_connection(connection)
#
#         return get_billing_items(audit_number)
#
#     finally:
#         if db_connection:
#             db_connection.close()


# ================================================================
# INÍCIO - IMPLEMENTAÇÃO TEMPORÁRIA COM MOCK
# ================================================================

from fastapi import APIRouter, Query

from app.models.billing_items import get_billing_items
from app.models.mock import audits


router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"]
)


@router.get("/")
def get_audits(
    connection: str = Query(...)
):
    return audits


@router.get("/{audit_number}/billing-items")
def get_audit_billing_items(
    audit_number: int,
    connection: str = Query(...)
):
    return get_billing_items(audit_number)


# ================================================================
# FIM - IMPLEMENTAÇÃO TEMPORÁRIA COM MOCK
# ================================================================