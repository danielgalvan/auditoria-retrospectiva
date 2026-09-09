from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import Response

from app.auth import require_authenticated_connection
from app.models.audit_history import build_history_csv, build_history_pdf
from app.services.application_logs import record_log, render_sql_with_parameters
from app.services.previous_analysis_guides import (
    PREVIOUS_ANALYSIS_GUIDES_SQL,
    build_previous_guides_history,
    get_previous_analysis_guides,
)
from app.services.user_connection import get_user_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


def _get_history(db_connection, audit_number, insured_sequence, username):
    guides = get_previous_analysis_guides(db_connection, audit_number, insured_sequence)
    if not guides:
        raise HTTPException(
            status_code=404, detail="Não há guias anteriores para a análise"
        )
    return build_previous_guides_history(audit_number, username, guides)


@router.get("/{audit_number}/history")
def get_audit_history(
    audit_number: int,
    connection: str = Query(...),
    nr_seq_segurado: int = Query(...),
    request: Request = None,
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        try:
            return _get_history(
                db_connection, audit_number, nr_seq_segurado, session["username"]
            )
        except HTTPException as error:
            parameters = {
                "nr_seq_analise": audit_number,
                "nr_seq_segurado": nr_seq_segurado,
            }
            record_log(
                "error",
                "previous_guides_not_found",
                "Não há guias anteriores para a análise.",
                {
                    "auditNumber": audit_number,
                    "connection": connection,
                    "user": session.get("display_name")
                    or session.get("username")
                    or "Não informado",
                    "httpStatus": error.status_code,
                    "queryTemplate": PREVIOUS_ANALYSIS_GUIDES_SQL.strip(),
                    "queryWithParameters": render_sql_with_parameters(
                        PREVIOUS_ANALYSIS_GUIDES_SQL.strip(), parameters
                    ),
                    "parameters": parameters,
                    "frontendSource": (
                        request.headers.get("X-Client-Source") if request else None
                    ),
                },
            )
            raise
    finally:
        db_connection.close()


@router.get("/{audit_number}/history/export")
def export_audit_history(
    audit_number: int,
    connection: str = Query(...),
    nr_seq_segurado: int = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        history = _get_history(
            db_connection, audit_number, nr_seq_segurado, session["username"]
        )
        return Response(
            build_history_csv(history),
            media_type="text/csv; charset=utf-8",
            headers={
                "Content-Disposition": f'attachment; filename="auditoria-{audit_number}.csv"'
            },
        )
    finally:
        db_connection.close()


@router.get("/{audit_number}/history/pdf")
def export_audit_history_pdf(
    audit_number: int,
    connection: str = Query(...),
    nr_seq_segurado: int = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        history = _get_history(
            db_connection, audit_number, nr_seq_segurado, session["username"]
        )
        return Response(
            build_history_pdf(history),
            media_type="application/pdf",
            headers={
                "Content-Disposition": f'attachment; filename="auditoria-{audit_number}.pdf"'
            },
        )
    finally:
        db_connection.close()
