from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response

from app.security.session import require_authenticated_connection
from app.schemas.interchange.interchange_reports import InterchangeReportHeaderPayload
from app.services.interchange.doctors.interchange_report_doctors import (
    get_interchange_nurse_physician,
    get_interchange_report_doctors,
)
from app.services.interchange.reports.interchange_report_commands import (
    delete_interchange_report_interface,
    save_interchange_report_interface,
)
from app.services.interchange.reports.interchange_report_query import get_interchange_report_interface
from app.services.auth.session.user_connection import get_user_connection
from app.models.interchange.reports.interchange_report_pdf import build_interchange_report_pdf
from app.services.observability.audit_event_logging import record_audit_event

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
        previous_report = get_interchange_report_interface(
            db_connection, audit_number, payload.nr_seq_conta
        )
        previous_provider = str(
            ((previous_report or {}).get("details") or {}).get(
                "NR_SEQ_GRUPO_MEMBRO_MED"
            )
            or ""
        ).strip()
        new_provider = str(
            (payload.details.model_extra or {}).get("NR_SEQ_GRUPO_MEMBRO_MED") or ""
        ).strip()
        if (
            str(session.get("profile_role") or "").strip().upper() == "E"
            and (previous_report is None or new_provider != previous_provider)
        ):
            paired_doctor = get_interchange_nurse_physician(
                db_connection, session["username"]
            )
            if paired_doctor is None:
                raise HTTPException(
                    status_code=422,
                    detail="Não há médico par habilitado para seu usuário na aba Equipe.",
                )
            if new_provider != paired_doctor["code"]:
                raise HTTPException(
                    status_code=422,
                    detail="Selecione o médico par habilitado para seu usuário.",
                )
        result = save_interchange_report_interface(
            db_connection, audit_number, payload.model_dump(), session["username"]
        )
        if new_provider and previous_provider != new_provider:
            record_audit_event(
                connection,
                session,
                category="CHANGE",
                action="provider_changed",
                outcome="SUCCEEDED",
                source="BACKEND",
                resource_type="INTERCHANGE_REPORT",
                resource_id=payload.nr_seq_conta,
                http_method="PUT",
                endpoint="/audits/{audit_number}/interchange-report",
                http_status=200,
                details={
                    "previous_code": previous_provider or None,
                    "new_code": new_provider,
                },
            )
        else:
            record_audit_event(
                connection,
                session,
                category="CHANGE",
                action="interchange_report_saved",
                outcome="SUCCEEDED",
                source="BACKEND",
                resource_type="INTERCHANGE_REPORT",
                resource_id=payload.nr_seq_conta,
                http_method="PUT",
                endpoint="/audits/{audit_number}/interchange-report",
                http_status=200,
                details={"changed_fields": ["report_data"]},
            )
        return result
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
        deleted = delete_interchange_report_interface(
            db_connection, audit_number, nr_seq_conta
        )
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="interchange_report_deleted",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="INTERCHANGE_REPORT",
            resource_id=nr_seq_conta,
            http_method="DELETE",
            endpoint="/audits/{audit_number}/interchange-report",
            http_status=200,
            details={"changed_fields": ["report_deleted"]},
        )
        return {"deleted": deleted}
    finally:
        db_connection.close()
