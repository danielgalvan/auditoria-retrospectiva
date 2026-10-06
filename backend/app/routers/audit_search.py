"""Endpoints da pesquisa e ativação de auditorias."""

from decimal import Decimal
from time import perf_counter
from typing import Literal

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from app.security.session import require_authenticated_connection
from app.services.application_logs import record_log
from app.services.audit_event_logging import record_audit_event
from app.services.performance_metrics import schedule_endpoint_metric
from app.services.audit_search_executor import execute_audit_search
from app.services.provider_search_data import search_providers
from app.services.user_connection import get_user_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


class AuditSearchPayload(BaseModel):
    nr_seq_analise: int | None = None
    guide_type: str | None = None
    responsible_group: int | None = None
    group_role: Literal["G", "E", "M", "N", "O"] | None = None
    batch_number: int | None = None
    batch_protocol: int | None = None
    beneficiary_code: str | None = None
    provider_code: str | None = None
    status_codes: list[str] = Field(default_factory=list)
    analysis_situation: int = 0
    analysis_origin_scope: str | None = None
    value_filter: str | None = None
    amount_from: Decimal | None = None
    amount_to: Decimal | None = None
    operator_guide: str | None = None
    date_filter: str | None = None
    date_from: str | None = None
    date_to: str | None = None


@router.post("/search")
def search_audits(
    payload: AuditSearchPayload,
    background_tasks: BackgroundTasks,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = None
    started_at = perf_counter()
    try:
        db_connection = get_user_connection(connection, session)
        filters = payload.model_dump()
        transaction_id, audits, search_parameters = execute_audit_search(
            db_connection,
            filters,
            session["username"],
            int(session.get("establishment", 1)),
            session.get("profile_code"),
            session.get("audit_search_transaction_id"),
        )
        session["audit_search_transaction_id"] = transaction_id
        duration_ms = round((perf_counter() - started_at) * 1000)
        record_log(
            "procedure",
            "tasy_procedure_call",
            "Procedure ALIMENTA_TB_BUSCA_ANALISE_JS executada.",
            {
                "connection": connection,
                "user": session.get("display_name") or session["username"],
                "procedureName": "ALIMENTA_TB_BUSCA_ANALISE_JS",
                "procedureParameters": {
                    "DS_PARAM_BUSCA_P": search_parameters,
                    "NM_USUARIO_P": session["username"],
                    "CD_ESTABELECIMENTO_P": int(session.get("establishment", 1)),
                    "NR_ID_TRANSACAO_P": None,
                },
                "procedureOutputParameters": {"NR_ID_TRANSACAO_P": transaction_id},
                "resultCount": len(audits),
                "durationMs": duration_ms,
                "objectContext": {
                    "WHEB_USUARIO_PCK.NM_USUARIO": session["username"],
                    "WHEB_USUARIO_PCK.CD_ESTABELECIMENTO": int(
                        session.get("establishment", 1)
                    ),
                    "INTERFACE_CD_PERFIL_ATIVO": session.get("profile_code"),
                },
            },
        )
        record_log(
            "query",
            "audit_search",
            "Consulta de auditorias executada pela rotina nativa do Tasy.",
            {
                "connection": connection,
                "user": session.get("display_name") or session["username"],
                "parameters": {
                    **filters,
                    "cd_perfil": session.get("profile_code"),
                    "nr_id_transacao": transaction_id,
                },
                "procedureParameters": search_parameters,
                "resultCount": len(audits),
                "durationMs": duration_ms,
                "queryStrategy": "Procedure ALIMENTA_TB_BUSCA_ANALISE_JS e NR_ID_TRANSACAO retornado",
            },
        )
        record_audit_event(
            connection,
            session,
            category="ACCESS",
            action="audit_search_performed",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="AUDIT_SEARCH",
            http_method="POST",
            endpoint="/audits/search",
            http_status=200,
            duration_ms=duration_ms,
            result_count=len(audits),
        )
        schedule_endpoint_metric(
            background_tasks,
            connection,
            "/audits/search",
            "POST",
            duration_ms,
            result_count=len(audits),
        )
        return {"transactionId": transaction_id, "audits": audits}
    except ValueError as error:
        schedule_endpoint_metric(
            background_tasks,
            connection,
            "/audits/search",
            "POST",
            round((perf_counter() - started_at) * 1000),
            error=error,
        )
        raise HTTPException(
            status_code=422, detail="Data inválida para a pesquisa."
        ) from error
    except Exception as error:
        schedule_endpoint_metric(
            background_tasks,
            connection,
            "/audits/search",
            "POST",
            round((perf_counter() - started_at) * 1000),
            error=error,
        )
        raise
    finally:
        if db_connection:
            db_connection.close()


@router.get("/provider-search")
def search_audit_providers(
    name: str = Query(..., min_length=3, max_length=60),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = None
    try:
        db_connection = get_user_connection(connection, session)
        return search_providers(
            db_connection, name, int(session.get("establishment", 1))
        )
    finally:
        if db_connection:
            db_connection.close()
