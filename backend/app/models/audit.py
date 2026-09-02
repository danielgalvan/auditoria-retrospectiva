# A listagem e os blocos principais usam consultas Oracle.

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import Response
from pydantic import BaseModel
from datetime import date
from time import perf_counter

from app.models.audit_history import build_history_csv, build_history_pdf
from app.models.audit_messages import add_audit_message, get_audit_messages
from app.services.audit_technical_data import get_audit_technical_data
from app.services.beneficiary_data import get_beneficiary_data
from app.services.billing_batch_data import get_billing_batch_data
from app.services.billing_items_data import activate_billing_items, get_billing_items
from app.services.account_cid_data import get_account_cid, search_cids, update_account_audited_cid
from app.services.interchange_report_data import (
    create_interchange_report_data,
    delete_interchange_report_data,
    get_interchange_report_data,
    get_interchange_report_detail,
    update_interchange_report_data,
)
from app.services.interchange_authorized_procedures_data import get_interchange_authorized_procedures_data
from app.services.interchange_procedure_origins import get_interchange_procedure_origins
from app.services.interchange_procedures import search_interchange_procedures
from app.services.previous_analysis_guides import (
    PREVIOUS_ANALYSIS_GUIDES_SQL,
    build_previous_guides_history,
    get_previous_analysis_guides,
)
from app.services.audit_list_data import AUDIT_LIST_DATA_SQL, get_audit_list_data
from app.services.application_logs import record_log, render_sql_with_parameters
from app.services.responsible_groups_data import get_responsible_groups
from app.services.user_connection import get_user_connection
from app.services.beneficiary_data import BENEFICIARY_DATA_SQL
from app.services.beneficiary_search_data import search_beneficiaries
from app.models.auditor_doctors import add_doctor, doctors, update_doctor
from app.models.denial_reasons import (
    denial_reasons,
    sync_tasy_denial_reasons,
    update_denial_reason,
)
from app.auth import require_authenticated_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


class AuditedCidPayload(BaseModel):
    cid: str


class AuditMessagePayload(BaseModel):
    text: str
    author: str


class InterchangeReportDataPayload(BaseModel):
    procedureOrigin: str
    procedureCode: str
    procedureDate: date | None = None

class AuditorDoctorPayload(BaseModel):
    ds_nome: str
    cd_crm: str
    ie_ativo: str = "1"


class DenialReasonPayload(BaseModel):
    ds_motivo: str
    ie_ativo: str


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
    term: str = Query(..., min_length=1),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        return search_interchange_procedures(db_connection, ie_origem_proced, term)
    finally:
        db_connection.close()


@router.get("/auditor-doctors")
def get_auditor_doctors(connection: str = Query(...), active_only: bool = False):
    return [doctor for doctor in doctors if not active_only or doctor["ie_ativo"] == "1"]

@router.post("/auditor-doctors")
def create_auditor_doctor(payload: AuditorDoctorPayload, connection: str = Query(...)):
    return add_doctor(payload.model_dump())


@router.put("/auditor-doctors/{cd_medico}")
def update_auditor_doctor(
    cd_medico: int,
    payload: AuditorDoctorPayload,
    connection: str = Query(...),
):
    doctor = update_doctor(cd_medico, payload.model_dump())

    if doctor is None:
        raise HTTPException(status_code=404, detail="Médico auditor não encontrado")

    return doctor


@router.get("/denial-reasons")
def get_denial_reasons(
    connection: str = Query(...),
    active_only: bool = False,
    described_only: bool = False,
):
    return [
        reason
        for reason in denial_reasons
        if (not active_only or reason["ie_ativo"] == "1")
        and (not described_only or bool(reason["ds_motivo"].strip()))
    ]


@router.post("/denial-reasons/sync-tasy")
def sync_denial_reasons_from_tasy(connection: str = Query(...)):
    return sync_tasy_denial_reasons()


@router.put("/denial-reasons/{nr_sequencia}")
def update_denial_reason_item(
    nr_sequencia: int,
    payload: DenialReasonPayload,
    connection: str = Query(...),
):
    reason = update_denial_reason(nr_sequencia, payload.model_dump())

    if reason is None:
        raise HTTPException(status_code=404, detail="Motivo de glosa não encontrado")

    return reason


@router.get("/")
def get_audits(
    connection: str = Query(...),
    nr_seq_analise: int | None = Query(default=None),
    guide_type: str | None = Query(default=None),
    audit_status: str | None = Query(default=None),
    auditor_responsibility: str = Query(
        default="all",
        pattern="^(all|mine|assigned|unassigned)$",
    ),
    responsible_group: int | None = Query(default=None),
    batch_number: int | None = Query(default=None),
    batch_protocol: int | None = Query(default=None),
    provider_name: str | None = Query(default=None),
    original_value_from: float | None = Query(default=None),
    original_value_to: float | None = Query(default=None),
    date_filter: str | None = Query(default=None, pattern="^(receivedDate|startDate|endDate)$"),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    beneficiary_code: int | None = Query(default=None),
    beneficiary_name: str | None = Query(default=None),
    operator_guide: str | None = Query(default=None),
    release_audit_alert: bool = Query(default=False),
    analysis_origin: str | None = Query(default=None),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = None

    try:
        db_connection = get_user_connection(connection, session)
        started_at = perf_counter()
        current_username = session.get("username")
        audits = get_audit_list_data(
            db_connection,
            nr_seq_analise,
            guide_type,
            audit_status,
            auditor_responsibility,
            current_username,
            responsible_group,
            batch_number,
            batch_protocol,
            provider_name,
            original_value_from=original_value_from,
            original_value_to=original_value_to,
            date_filter=date_filter,
            date_from=date_from,
            date_to=date_to,
            beneficiary_code=beneficiary_code,
            beneficiary_name=beneficiary_name,
            operator_guide=operator_guide,
            release_audit_alert=release_audit_alert,
            analysis_origin=analysis_origin,
        )
        record_log(
            "query",
            "audit_list_query",
            "Consulta de auditorias executada.",
            {
                "connection": connection,
                "user": session.get("display_name") or session.get("username") or "Não informado",
                "parameters": {
                    "nr_seq_analise": nr_seq_analise,
                    "guide_type": guide_type,
                    "audit_status": audit_status,
                    "auditor_responsibility": auditor_responsibility,
                    "current_username": current_username,
                    "responsible_group": responsible_group,
                    "batch_number": batch_number,
                    "batch_protocol": batch_protocol,
                    "provider_name": provider_name,
                    "original_value_from": original_value_from,
                    "original_value_to": original_value_to,
                    "date_filter": date_filter,
                    "date_from": date_from,
                    "date_to": date_to,
                    "beneficiary_code": beneficiary_code,
                    "beneficiary_name": beneficiary_name,
                    "operator_guide": operator_guide,
                    "release_audit_alert": release_audit_alert,
                    "analysis_origin": analysis_origin,
                },
                "queryTemplate": AUDIT_LIST_DATA_SQL.strip(),
                "queryWithParameters": render_sql_with_parameters(
                    AUDIT_LIST_DATA_SQL.strip(),
                    {
                        "nr_seq_analise": nr_seq_analise,
                        "guide_type": guide_type,
                        "audit_status": audit_status,
                        "auditor_responsibility": auditor_responsibility,
                        "current_username": current_username,
                        "responsible_group": responsible_group,
                        "batch_number": batch_number,
                        "batch_protocol": batch_protocol,
                        "provider_name": provider_name,
                        "original_value_from": original_value_from,
                        "original_value_to": original_value_to,
                        "date_filter": date_filter,
                        "date_from": date_from,
                        "date_to": date_to,
                        "beneficiary_code": beneficiary_code,
                        "beneficiary_name": beneficiary_name,
                        "operator_guide": operator_guide,
                        "release_audit_alert": release_audit_alert,
                        "analysis_origin": analysis_origin,
                    },
                ),
                "resultCount": len(audits),
                "durationMs": round((perf_counter() - started_at) * 1000),
                "queryStrategy": "Última transação por auditoria",
            },
        )
        return audits
    finally:
        if db_connection:
            db_connection.close()


@router.get("/responsible-groups")
def get_audit_responsible_groups(
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = None
    try:
        db_connection = get_user_connection(connection, session)
        return get_responsible_groups(db_connection, session.get("establishment", 1))
    finally:
        if db_connection:
            db_connection.close()


@router.get("/beneficiary-search")
def search_audit_beneficiaries(
    name: str = Query(..., min_length=3, max_length=60),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = None
    try:
        db_connection = get_user_connection(connection, session)
        return search_beneficiaries(db_connection, name)
    finally:
        if db_connection:
            db_connection.close()


@router.get("/cid-search")
def search_account_cids(
    term: str = Query(..., min_length=2, max_length=120),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        return search_cids(db_connection, term)
    finally:
        db_connection.close()


@router.get("/{audit_number}/beneficiary")
def get_audit_beneficiary(
    audit_number: int,
    request: Request,
    connection: str = Query(...),
    nr_id_transacao: int | None = Query(default=None),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = None

    try:
        db_connection = get_user_connection(connection, session)
        transaction_id = nr_id_transacao or session.get("audit_search_transaction_id")
        if transaction_id is None:
            raise HTTPException(status_code=409, detail="Execute uma pesquisa antes de abrir os detalhes da auditoria.")
        beneficiary_data = get_beneficiary_data(db_connection, audit_number, transaction_id)

        if beneficiary_data is None:
            parameters = {"nr_seq_analise": audit_number, "nr_id_transacao": transaction_id}
            record_log(
                "error",
                "beneficiary_not_found",
                "Dados do beneficiário não encontrados para a auditoria.",
                {
                    "auditNumber": audit_number,
                    "connection": connection,
                    "user": session.get("display_name") or session.get("username") or "Não informado",
                    "queryTemplate": BENEFICIARY_DATA_SQL.strip(),
                    "queryWithParameters": render_sql_with_parameters(
                        BENEFICIARY_DATA_SQL.strip(), parameters,
                    ),
                    "parameters": parameters,
                    "frontendSource": request.headers.get("X-Client-Source"),
                    "frontendAlertSource": request.headers.get("X-Client-Alert-Source"),
                },
            )
            raise HTTPException(status_code=404, detail="Beneficiário não encontrado para a análise")

        return beneficiary_data
    finally:
        if db_connection:
            db_connection.close()


@router.get("/{audit_number}/technical-data")
def get_audit_technical_details(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = None

    try:
        db_connection = get_user_connection(connection, session)
        transaction_id = session.get("audit_search_transaction_id")
        if transaction_id is None:
            raise HTTPException(status_code=409, detail="Execute uma pesquisa antes de abrir os detalhes da auditoria.")
        technical_data = get_audit_technical_data(db_connection, audit_number, transaction_id)

        if technical_data is None:
            raise HTTPException(status_code=404, detail="Dados técnicos não encontrados para a análise")

        return technical_data
    finally:
        if db_connection:
            db_connection.close()


@router.get("/{audit_number}/billing-batch-data")
def get_audit_billing_batch_data(
    audit_number: int,
    connection: str = Query(...),
    nr_id_transacao: int | None = Query(default=None),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = None

    try:
        db_connection = get_user_connection(connection, session)
        transaction_id = nr_id_transacao or session.get("audit_search_transaction_id")
        if transaction_id is None:
            raise HTTPException(status_code=409, detail="Execute uma pesquisa antes de abrir os detalhes da auditoria.")
        batch_data = get_billing_batch_data(db_connection, audit_number, transaction_id)

        if batch_data is None:
            raise HTTPException(status_code=404, detail="Lote de faturamento não encontrado para a análise")

        return batch_data
    finally:
        if db_connection:
            db_connection.close()


@router.get("/{audit_number}/billing-items")
def get_audit_billing_items(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = None

    try:
        db_connection = get_user_connection(connection, session)
        transaction_id = activate_billing_items(
            db_connection,
            audit_number,
            session["username"],
        )
        # Esta transação é exclusiva da W_PLS_ANALISE_ITEM. A transação da
        # pesquisa continua sendo usada pela PLS_ANALISE_CONTA_TEMP e não pode
        # ser sobrescrita aqui.
        session["audit_billing_transaction_id"] = transaction_id
        return {
            "transactionId": transaction_id,
            "items": get_billing_items(db_connection, audit_number, transaction_id),
        }
    finally:
        if db_connection:
            db_connection.close()


@router.get("/{audit_number}/account-cid")
def get_audit_account_cid(
    audit_number: int,
    nr_seq_conta: int = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        cid = get_account_cid(db_connection, audit_number, nr_seq_conta)
        if not cid:
            raise HTTPException(status_code=404, detail="CID principal não encontrado para a conta")
        return cid
    finally:
        db_connection.close()


@router.get("/{audit_number}/interchange-report-data")
def get_audit_interchange_report_data(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        return get_interchange_report_data(db_connection, audit_number)
    finally:
        db_connection.close()


@router.get("/{audit_number}/interchange-report-data/{nr_sequencia}")
def get_audit_interchange_report_detail(
    audit_number: int,
    nr_sequencia: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        item = get_interchange_report_detail(db_connection, audit_number, nr_sequencia)
        if item is None:
            raise HTTPException(status_code=404, detail="Procedimento não encontrado para a auditoria")
        return item
    finally:
        db_connection.close()


@router.put("/{audit_number}/interchange-report-data/{nr_sequencia}")
def update_audit_interchange_report_data(
    audit_number: int,
    nr_sequencia: int,
    payload: InterchangeReportDataPayload,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    procedure_origin = payload.procedureOrigin.strip()
    procedure_code = payload.procedureCode.strip()
    if not procedure_origin or not procedure_code:
        raise HTTPException(status_code=400, detail="Origem e código do procedimento são obrigatórios")

    db_connection = get_user_connection(connection, session)
    try:
        if not update_interchange_report_data(
            db_connection,
            audit_number,
            nr_sequencia,
            procedure_origin,
            procedure_code,
            payload.procedureDate,
            session["username"],
        ):
            raise HTTPException(status_code=404, detail="Procedimento não encontrado para a auditoria")
        return get_interchange_report_detail(db_connection, audit_number, nr_sequencia)
    finally:
        db_connection.close()


@router.post("/{audit_number}/interchange-report-data")
def create_audit_interchange_report_data(
    audit_number: int,
    payload: InterchangeReportDataPayload,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    procedure_origin = payload.procedureOrigin.strip()
    procedure_code = payload.procedureCode.strip()
    if not procedure_origin or not procedure_code:
        raise HTTPException(status_code=400, detail="Origem e código do procedimento são obrigatórios")

    db_connection = get_user_connection(connection, session)
    try:
        nr_sequencia = create_interchange_report_data(
            db_connection,
            audit_number,
            procedure_origin,
            procedure_code,
            payload.procedureDate,
            session["username"],
        )
        return get_interchange_report_detail(db_connection, audit_number, nr_sequencia)
    finally:
        db_connection.close()


@router.delete("/{audit_number}/interchange-report-data/{nr_sequencia}", status_code=204)
def delete_audit_interchange_report_data(
    audit_number: int,
    nr_sequencia: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        if not delete_interchange_report_data(db_connection, audit_number, nr_sequencia):
            raise HTTPException(status_code=404, detail="Procedimento não encontrado para a auditoria")
    finally:
        db_connection.close()


@router.get("/{audit_number}/interchange-authorized-procedures-data")
def get_audit_interchange_authorized_procedures_data(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        return get_interchange_authorized_procedures_data(db_connection, audit_number)
    finally:
        db_connection.close()


@router.get("/{audit_number}/messages")
def get_messages(
    audit_number: int,
    connection: str = Query(...)
):
    return get_audit_messages(audit_number)


@router.post("/{audit_number}/messages")
def create_message(
    audit_number: int,
    payload: AuditMessagePayload,
    connection: str = Query(...)
):
    if not payload.text.strip():
        raise HTTPException(status_code=400, detail="A mensagem não pode estar vazia")
    return add_audit_message(audit_number, payload.text, payload.author)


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
        guides = get_previous_analysis_guides(
            db_connection,
            audit_number,
            nr_seq_segurado,
        )
        if not guides:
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
                    "user": session.get("display_name") or session.get("username") or "Não informado",
                    "httpStatus": 404,
                    "queryTemplate": PREVIOUS_ANALYSIS_GUIDES_SQL.strip(),
                    "queryWithParameters": render_sql_with_parameters(
                        PREVIOUS_ANALYSIS_GUIDES_SQL.strip(), parameters,
                    ),
                    "parameters": parameters,
                    "frontendSource": request.headers.get("X-Client-Source") if request else None,
                },
            )
            raise HTTPException(status_code=404, detail="Não há guias anteriores para a análise")
        return build_previous_guides_history(audit_number, session["username"], guides)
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
        guides = get_previous_analysis_guides(
            db_connection,
            audit_number,
            nr_seq_segurado,
        )
        if not guides:
            raise HTTPException(status_code=404, detail="Não há guias anteriores para a análise")
        history = build_previous_guides_history(audit_number, session["username"], guides)
        return Response(build_history_csv(history), media_type="text/csv; charset=utf-8", headers={"Content-Disposition": f'attachment; filename="auditoria-{audit_number}.csv"'})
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
        guides = get_previous_analysis_guides(
            db_connection,
            audit_number,
            nr_seq_segurado,
        )
        if not guides:
            raise HTTPException(status_code=404, detail="Não há guias anteriores para a análise")
        history = build_previous_guides_history(audit_number, session["username"], guides)
        return Response(build_history_pdf(history), media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="auditoria-{audit_number}.pdf"'})
    finally:
        db_connection.close()


@router.patch("/{audit_number}/audited-cid")
def update_audited_cid(
    audit_number: int,
    payload: AuditedCidPayload,
    nr_seq_conta: int = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        cid = payload.cid.strip().upper()
        saved_cid = update_account_audited_cid(
            db_connection,
            audit_number,
            nr_seq_conta,
            cid,
            session["username"],
        )
        if saved_cid is None:
            raise HTTPException(status_code=404, detail="Conta não encontrada para a auditoria")

        account_cid = get_account_cid(db_connection, audit_number, nr_seq_conta)
        return {"auditedCid": account_cid["auditedCid"] if account_cid else ""}
    finally:
        db_connection.close()
