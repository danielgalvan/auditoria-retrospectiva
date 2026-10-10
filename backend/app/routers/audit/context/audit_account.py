from fastapi import APIRouter, Depends, HTTPException, Query, Request

from app.security.session import require_authenticated_connection
from app.services.observability.application_logs import record_log
from app.services.audit.context.beneficiary_data import get_beneficiary_data
from app.services.audit.context.beneficiary_search_data import search_beneficiaries
from app.services.audit.context.billing_batch_data import get_billing_batch_data
from app.services.auth.session.user_connection import get_user_connection
from app.services.observability.audit_event_logging import record_audit_event

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


@router.get("/beneficiary-search")
def search_audit_beneficiaries(
    name: str = Query(..., min_length=3, max_length=60),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Pesquisa beneficiários para o filtro da listagem."""
    db_connection = get_user_connection(connection, session)
    try:
        return search_beneficiaries(db_connection, name)
    finally:
        db_connection.close()


@router.get("/{audit_number}/beneficiary")
def get_audit_beneficiary(
    audit_number: int,
    request: Request,
    connection: str = Query(...),
    nr_id_transacao: int | None = Query(None),
    session: dict = Depends(require_authenticated_connection),
):
    """Carrega os dados do beneficiário da transação pesquisada."""
    db_connection = get_user_connection(connection, session)
    try:
        transaction_id = nr_id_transacao or session.get("audit_search_transaction_id")
        if transaction_id is None:
            raise HTTPException(
                status_code=409,
                detail="Execute uma pesquisa antes de abrir os detalhes da auditoria.",
            )
        data = get_beneficiary_data(db_connection, audit_number, transaction_id)
        if data is None:
            record_log(
                "error",
                "beneficiary_not_found",
                "Dados do beneficiário não encontrados para a auditoria.",
                {
                    "auditNumber": audit_number,
                    "connection": connection,
                    "user": session.get("display_name")
                    or session.get("username")
                    or "Não informado",
                    "queryStrategy": "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_BENEFICIARIO",
                    "parameters": {
                        "nr_seq_analise": audit_number,
                        "nr_id_transacao": transaction_id,
                    },
                    "frontendSource": request.headers.get("X-Client-Source"),
                    "frontendAlertSource": request.headers.get("X-Client-Alert-Source"),
                },
            )
            raise HTTPException(
                status_code=404, detail="Beneficiário não encontrado para a análise"
            )
        record_audit_event(
            connection,
            session,
            category="ACCESS",
            action="analysis_opened",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="ANALYSIS",
            resource_id=audit_number,
            http_method="GET",
            endpoint="/audits/{audit_number}/beneficiary",
            http_status=200,
        )
        return data
    finally:
        db_connection.close()


@router.get("/{audit_number}/billing-batch-data")
def get_audit_billing_batch_data(
    audit_number: int,
    connection: str = Query(...),
    nr_id_transacao: int | None = Query(None),
    session: dict = Depends(require_authenticated_connection),
):
    """Carrega os dados do lote de faturamento da conta."""
    db_connection = get_user_connection(connection, session)
    try:
        transaction_id = nr_id_transacao or session.get("audit_search_transaction_id")
        if transaction_id is None:
            raise HTTPException(
                status_code=409,
                detail="Execute uma pesquisa antes de abrir os detalhes da auditoria.",
            )
        data = get_billing_batch_data(db_connection, audit_number, transaction_id)
        if data is None:
            raise HTTPException(
                status_code=404,
                detail="Lote de faturamento não encontrado para a análise",
            )
        return data
    finally:
        db_connection.close()
