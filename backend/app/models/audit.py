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

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import Response
from pydantic import BaseModel

from app.models.account_tabs import build_audit_account, format_currency
from app.models.audit_history import build_audit_history, build_history_csv, build_history_pdf
from app.models.audit_messages import add_audit_message, get_audit_messages
from app.models.interchange_report import build_interchange_report
from app.models.mock import audits
from app.models.auditor_doctors import add_doctor, doctors, update_doctor
from app.models.denial_reasons import (
    denial_reasons,
    sync_tasy_denial_reasons,
    update_denial_reason,
)

# Consulta futura para o cabeçalho da auditoria:
# SELECT
#     auditoria.numero,
#     lote.numero_lote,
#     prestador.nome,
#     beneficiario.nome,
#     auditoria.valor_conta,
#     auditoria.cid_prestador,
#     auditoria.cid_auditor
# FROM auditoria
# JOIN lote ON lote.id = auditoria.lote_id
# JOIN beneficiario ON beneficiario.id = auditoria.beneficiario_id
# WHERE auditoria.numero = :audit_number;
#
# Exemplo didático com três tabelas (pedido, pedido_item e pedido_cliente):
# SELECT
#     pedido.id AS pedido_id,
#     pedido.data_criacao,
#     pedido_cliente.nome AS cliente_nome,
#     pedido_item.codigo AS item_codigo,
#     pedido_item.descricao AS item_descricao,
#     pedido_item.quantidade,
#     pedido_item.valor_total
# FROM pedido
# JOIN pedido_cliente ON pedido_cliente.pedido_id = pedido.id
# JOIN pedido_item ON pedido_item.pedido_id = pedido.id
# WHERE pedido.id = :pedido_id;
#
# Exemplo de execução em Python (o equivalente conceitual ao PreparedStatement):
# cursor = db_connection.cursor()
# cursor.execute(SQL_PEDIDO, {"pedido_id": pedido_id})
# columns = [column[0] for column in cursor.description]
# rows = [dict(zip(columns, row)) for row in cursor.fetchall()]

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"]
)


class AuditedCidPayload(BaseModel):
    cid: str


class AuditMessagePayload(BaseModel):
    text: str
    author: str

class AuditorDoctorPayload(BaseModel):
    ds_nome: str
    cd_crm: str
    ie_ativo: str = "1"


class DenialReasonPayload(BaseModel):
    ds_motivo: str
    ie_ativo: str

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
    # Consulta futura:
    # SELECT nr_seq_motivo, ie_ativo FROM motivo_glosa;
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
    connection: str = Query(...)
):
    return [with_account_totals(audit) for audit in audits]


@router.get("/{audit_number}/billing-items")
def get_audit_billing_items(
    audit_number: int,
    connection: str = Query(...)
):
    account = build_audit_account(audit_number)
    return [{**item, "batch": next((audit["batch"] for audit in audits if audit["number"] == audit_number), ""), "provider": next((audit["provider"] for audit in audits if audit["number"] == audit_number), "")} for item in account["billingItems"]]


@router.get("/{audit_number}/tabs-data")
def get_account_tabs_data(
    audit_number: int,
    connection: str = Query(...)
):
    if not any(item["number"] == audit_number for item in audits):
        raise HTTPException(status_code=404, detail="Auditoria não encontrada")

    return build_audit_account(audit_number)


@router.get("/{audit_number}/interchange-report")
def get_interchange_report(
    audit_number: int,
    connection: str = Query(...)
):
    audit = next((item for item in audits if item["number"] == audit_number), None)
    if not audit:
        raise HTTPException(status_code=404, detail="Auditoria não encontrada")
    return build_interchange_report(audit)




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
    connection: str = Query(...)
):
    audit = next((item for item in audits if item["number"] == audit_number), None)
    if not audit:
        raise HTTPException(status_code=404, detail="Auditoria não encontrada")

    return build_audit_history(audit_number, audit, build_audit_account(audit_number))


@router.get("/{audit_number}/history/export")
def export_audit_history(
    audit_number: int,
    connection: str = Query(...)
):
    audit = next((item for item in audits if item["number"] == audit_number), None)
    if not audit:
        raise HTTPException(status_code=404, detail="Auditoria não encontrada")

    history = build_audit_history(audit_number, audit, build_audit_account(audit_number))
    return Response(build_history_csv(history), media_type="text/csv; charset=utf-8", headers={"Content-Disposition": f'attachment; filename="auditoria-{audit_number}.csv"'})


@router.get("/{audit_number}/history/pdf")
def export_audit_history_pdf(
    audit_number: int,
    connection: str = Query(...)
):
    audit = next((item for item in audits if item["number"] == audit_number), None)
    if not audit:
        raise HTTPException(status_code=404, detail="Auditoria não encontrada")

    return Response(build_history_pdf(build_audit_history(audit_number, audit, build_audit_account(audit_number))), media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="auditoria-{audit_number}.pdf"'})


@router.patch("/{audit_number}/audited-cid")
def update_audited_cid(
    audit_number: int,
    payload: AuditedCidPayload,
    connection: str = Query(...)
):
    audit = next((item for item in audits if item["number"] == audit_number), None)

    if not audit:
        raise HTTPException(status_code=404, detail="Auditoria não encontrada")

    audit["auditedCid"] = payload.cid.strip() or None
    return with_account_totals(audit)


def with_account_totals(audit: dict) -> dict:
    """Aplica os totalizadores da Conta geral aos dados técnicos da auditoria."""
    account = build_audit_account(audit["number"])
    items = account["tabs"]["general"]["items"]
    account_value = sum(item["totalValue"] for item in items)
    discount_value = sum(item["discountValue"] for item in items)
    current_value = account_value - discount_value

    return {
        **audit,
        "estimatedValue": format_currency(account_value),
        "currentValue": format_currency(current_value),
        "auditedValue": format_currency(discount_value),
        "finalValue": format_currency(current_value),
    }


# ================================================================
# FIM - IMPLEMENTAÇÃO TEMPORÁRIA COM MOCK
# ================================================================
