"""Catálogos e dados auxiliares do relatório de intercâmbio."""

from fastapi import APIRouter, Depends, HTTPException, Query

from app.security.session import require_authenticated_connection
from app.services.audit.items.billing_items_data import activate_billing_items
from app.services.interchange.catalogs.interchange_procedure_origins import (
    get_interchange_procedure_origins,
)
from app.services.interchange.catalogs.interchange_procedures import (
    search_interchange_procedures,
)
from app.services.interchange.reports.interchange_report_analysis_data import (
    get_interchange_report_analysis_data,
)
from app.services.interchange.doctors.interchange_report_doctors import (
    get_interchange_report_doctors_for_user,
)
from app.services.auth.session.user_connection import managed_user_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


@router.get("/interchange-procedure-origins")
def get_interchange_procedure_origins_data(
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    with managed_user_connection(connection, session) as db_connection:
        return get_interchange_procedure_origins(db_connection)


@router.get("/interchange-procedures")
def search_interchange_procedures_data(
    ie_origem_proced: str = Query(...),
    term: str = Query(..., min_length=2),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    with managed_user_connection(connection, session) as db_connection:
        return search_interchange_procedures(db_connection, ie_origem_proced, term)


@router.get("/interchange-report-doctors")
def get_interchange_report_doctors_data(
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    with managed_user_connection(connection, session) as db_connection:
        return get_interchange_report_doctors_for_user(
            db_connection,
            str(session.get("username") or ""),
            session.get("profile_role"),
        )


@router.get("/{audit_number}/interchange-report-analysis-data")
def get_audit_interchange_report_analysis_data(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    with managed_user_connection(connection, session) as db_connection:
        transaction_id = activate_billing_items(
            db_connection, audit_number, session["username"]
        )
        analysis_data = get_interchange_report_analysis_data(
            db_connection, audit_number, transaction_id
        )
        if not analysis_data:
            raise HTTPException(status_code=404, detail="Análise não encontrada")
        return analysis_data
