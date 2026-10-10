"""Catálogos e dados auxiliares do relatório de intercâmbio."""

from fastapi import APIRouter, Depends, HTTPException, Query

from app.security.session import require_authenticated_connection
from app.services.audit.items.billing_items_data import activate_billing_items
from app.services.interchange.doctors.interchange_doctor_catalog import get_interchange_doctor_catalog
from app.services.interchange.catalogs.interchange_procedure_origins import get_interchange_procedure_origins
from app.services.interchange.catalogs.interchange_procedures import search_interchange_procedures
from app.services.interchange.reports.interchange_report_account_data import (
    get_interchange_report_account_data,
)
from app.services.interchange.doctors.interchange_report_doctors import (
    get_interchange_nurse_physician,
    get_interchange_report_doctors,
)
from app.services.auth.session.user_connection import get_user_connection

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
    db_connection = get_user_connection(connection, session)
    try:
        return get_interchange_procedure_origins(db_connection)
    finally:
        db_connection.close()


@router.get("/interchange-procedures")
def search_interchange_procedures_data(
    ie_origem_proced: str = Query(...),
    term: str = Query(..., min_length=2),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        return search_interchange_procedures(db_connection, ie_origem_proced, term)
    finally:
        db_connection.close()


@router.get("/interchange-report-doctors")
def get_interchange_report_doctors_data(
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        doctors = get_interchange_report_doctors(db_connection)
        if str(session.get("profile_role") or "").strip().upper() != "E":
            if str(session.get("profile_role") or "").strip().upper() == "M":
                username = str(session.get("username") or "").strip().upper()
                current_user = next(
                    (
                        member
                        for member in get_interchange_doctor_catalog(db_connection)
                        if member["username"].strip().upper() == username
                        and member["role"] == "Médica"
                        and member["active"]
                    ),
                    None,
                )
                current_code = current_user["code"] if current_user else None
                return [
                    {**doctor, "isCurrentUser": doctor["code"] == current_code}
                    for doctor in doctors
                ]
            return doctors

        paired_doctor = get_interchange_nurse_physician(
            db_connection, session["username"]
        )
        if paired_doctor is None:
            return []
        return [
            doctor
            for doctor in doctors
            if doctor["code"] == paired_doctor["code"]
        ]
    finally:
        db_connection.close()


@router.get("/{audit_number}/interchange-report-account-data")
def get_audit_interchange_report_account_data(
    audit_number: int,
    nr_seq_conta: int = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        transaction_id = activate_billing_items(
            db_connection, audit_number, session["username"]
        )
        account_data = get_interchange_report_account_data(
            db_connection, audit_number, nr_seq_conta, transaction_id
        )
        if not account_data:
            raise HTTPException(
                status_code=404, detail="Conta não encontrada para a auditoria"
            )
        return account_data
    finally:
        db_connection.close()
