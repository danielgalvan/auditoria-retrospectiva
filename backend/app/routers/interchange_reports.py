from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response

from app.security.session import require_authenticated_connection
from app.schemas.interchange_reports import InterchangeReportHeaderPayload
from app.services.interchange_report_doctors import get_interchange_report_doctors
from app.services.interchange_report_commands import (
    delete_interchange_report_interface,
    save_interchange_report_interface,
)
from app.services.interchange_report_query import get_interchange_report_interface
from app.security.audit_permissions import ensure_audit_route_editable
from app.services.user_connection import get_user_connection
from app.models.interchange_report_pdf import build_interchange_report_pdf

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


@router.get("/{audit_number}/interchange-report")
def get_audit_interchange_report_interface(
    audit_number: int,
    nr_seq_conta: int = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        report = get_interchange_report_interface(
            db_connection, audit_number, nr_seq_conta
        )
        return {"saved": report is not None, "data": report}
    finally:
        db_connection.close()


@router.get("/{audit_number}/interchange-report/pdf")
def export_audit_interchange_report_pdf(
    audit_number: int,
    nr_seq_conta: int = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        report = get_interchange_report_interface(
            db_connection, audit_number, nr_seq_conta
        )
        if report is None:
            raise HTTPException(
                status_code=404, detail="Relatório de intercâmbio ainda não foi salvo"
            )
        doctors = get_interchange_report_doctors(db_connection)
        member_code = str(
            (report.get("details") or {}).get("NR_SEQ_GRUPO_MEMBRO_MED") or ""
        )
        member_name = next(
            (
                doctor.get("name")
                for doctor in doctors
                if str(doctor.get("code")) == member_code
            ),
            None,
        )
        return Response(
            build_interchange_report_pdf(
                report, audit_number, nr_seq_conta, member_name
            ),
            media_type="application/pdf",
            headers={
                "Content-Disposition": f'attachment; filename="intercambio-{audit_number}-{nr_seq_conta}.pdf"'
            },
        )
    finally:
        db_connection.close()


@router.put("/{audit_number}/interchange-report")
def save_audit_interchange_report_interface(
    audit_number: int,
    payload: InterchangeReportHeaderPayload,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        ensure_audit_route_editable(db_connection, audit_number, session)
        return save_interchange_report_interface(
            db_connection, audit_number, payload.model_dump(), session["username"]
        )
    finally:
        db_connection.close()


@router.delete("/{audit_number}/interchange-report")
def delete_audit_interchange_report_interface(
    audit_number: int,
    nr_seq_conta: int = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        ensure_audit_route_editable(db_connection, audit_number, session)
        return {
            "deleted": delete_interchange_report_interface(
                db_connection, audit_number, nr_seq_conta
            )
        }
    finally:
        db_connection.close()
