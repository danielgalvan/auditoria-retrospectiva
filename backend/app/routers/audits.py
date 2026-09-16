from datetime import date
from time import perf_counter
from typing import Literal

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request

from app.auth import require_authenticated_connection
from app.schemas.audits import AuditedCidPayload
from app.services.account_cid_data import (
    get_account_cid,
    search_cids,
    update_account_audited_cid,
)
from app.services.application_logs import record_log, render_sql_with_parameters
from app.services.performance_metrics import schedule_endpoint_metric
from app.services.audit_list_data import AUDIT_LIST_DATA_SQL, get_audit_list_data
from app.services.audit_technical_data import get_audit_technical_data
from app.services.audit_authorizations_data import (
    get_account_guide_number,
    get_audit_authorizations,
)
from app.services.audit_protocol_data import (
    get_account_protocol_number,
    get_audit_protocol,
)
from app.services.audit_occurrences_data import (
    activate_audit_occurrences,
    get_audit_occurrences,
)
from app.services.beneficiary_data import BENEFICIARY_DATA_SQL, get_beneficiary_data
from app.services.beneficiary_search_data import search_beneficiaries
from app.services.billing_batch_data import get_billing_batch_data
from app.services.billing_items_data import (
    activate_billing_items,
    get_billing_general_items,
    get_billing_header_data,
    get_billing_items,
    has_billing_items_source,
)
from app.services.account_honoraria_data import get_account_honoraria
from app.services.audit_editability import (
    AuditReadOnlyError,
    clear_start_analysis_decision,
    ensure_audit_editable,
    get_audit_editability,
    get_start_analysis_decision,
    set_start_analysis_decision,
)
from app.services.audit_assumption import assume_audit
from app.services.audit_release import release_audit
from app.services.audit_finalize import finalize_audit
from app.services.audit_undo_finalize import undo_finalize_audit
from app.services.responsible_groups_data import get_responsible_groups
from app.services.user_connection import get_user_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


@router.get("/")
def get_audits(
    connection: str = Query(...),
    nr_seq_analise: int | None = Query(None),
    guide_type: str | None = Query(None),
    audit_status: str | None = Query(None),
    auditor_responsibility: str = Query(
        "all", pattern="^(all|mine|assigned|unassigned)$"
    ),
    responsible_group: int | None = Query(None),
    batch_number: int | None = Query(None),
    batch_protocol: int | None = Query(None),
    provider_name: str | None = Query(None),
    original_value_from: float | None = Query(None),
    original_value_to: float | None = Query(None),
    date_filter: str | None = Query(None, pattern="^(receivedDate|startDate|endDate)$"),
    date_from: date | None = Query(None),
    date_to: date | None = Query(None),
    beneficiary_code: int | None = Query(None),
    beneficiary_name: str | None = Query(None),
    operator_guide: str | None = Query(None),
    release_audit_alert: bool = Query(False),
    analysis_origin: str | None = Query(None),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = None
    parameters = {
        "nr_seq_analise": nr_seq_analise,
        "guide_type": guide_type,
        "audit_status": audit_status,
        "auditor_responsibility": auditor_responsibility,
        "current_username": session.get("username"),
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
    }
    try:
        db_connection = get_user_connection(connection, session)
        started_at = perf_counter()
        audits = get_audit_list_data(
            db_connection,
            nr_seq_analise,
            guide_type,
            audit_status,
            auditor_responsibility,
            session.get("username"),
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
                "user": session.get("display_name")
                or session.get("username")
                or "Não informado",
                "parameters": parameters,
                "queryTemplate": AUDIT_LIST_DATA_SQL.strip(),
                "queryWithParameters": render_sql_with_parameters(
                    AUDIT_LIST_DATA_SQL.strip(), parameters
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
    db_connection = get_user_connection(connection, session)
    try:
        return get_responsible_groups(db_connection, session.get("establishment", 1))
    finally:
        db_connection.close()


@router.get("/{audit_number}/editability")
def get_editability(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        return get_audit_editability(
            db_connection,
            audit_number,
            session.get("username"),
            get_start_analysis_decision(session, audit_number),
        )
    finally:
        db_connection.close()


@router.post("/{audit_number}/start-analysis-decision")
def save_start_analysis_decision(
    audit_number: int,
    decision: Literal["started", "declined"] = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        editability = get_audit_editability(
            db_connection, audit_number, session.get("username")
        )
        if not editability["requiresStartConfirmation"]:
            raise HTTPException(
                status_code=409,
                detail="A auditoria não está disponível para assunção pelo seu grupo.",
            )
        assumption = None
        if decision == "started":
            group_number = editability.get("responsibleGroup")
            if group_number is None:
                raise HTTPException(
                    status_code=409,
                    detail="Não foi possível identificar o grupo responsável pela auditoria.",
                )
            assumption = assume_audit(
                db_connection, audit_number, int(group_number), session.get("username", "")
            )
            assumptions = dict(session.get("audit_assumption_results", {}))
            assumptions[str(audit_number)] = assumption
            session["audit_assumption_results"] = assumptions
        set_start_analysis_decision(session, audit_number, decision)
        result = get_audit_editability(
            db_connection, audit_number, session.get("username"), decision
        )
        result["assumption"] = assumption
        if assumption is not None:
            refreshed_audits = get_audit_list_data(
                db_connection,
                nr_seq_analise=audit_number,
                current_username=session.get("username"),
            )
            result["audit"] = refreshed_audits[0] if refreshed_audits else None
        return result
    finally:
        db_connection.close()


@router.delete("/{audit_number}/start-analysis-decision", status_code=204)
def clear_saved_start_analysis_decision(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Reapresenta a confirmação em uma nova abertura pela listagem."""
    clear_start_analysis_decision(session, audit_number)


@router.delete("/{audit_number}/assumption")
def release_audit_assumption(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        editability = get_audit_editability(
            db_connection, audit_number, session.get("username")
        )
        username = (session.get("username") or "").strip()
        if (
            not editability.get("auditGroupSequence")
            or editability.get("responsibleUsername", "").upper() != username.upper()
        ):
            raise HTTPException(
                status_code=403,
                detail="Somente o auditor responsável pode se desvincular desta auditoria.",
            )
        try:
            release_audit(
                db_connection,
                int(editability["auditGroupSequence"]),
                username,
                audit_number,
                int(session.get("establishment", 1)),
            )
        except Exception as error:
            raise HTTPException(
                status_code=502,
                detail=f"Não foi possível desvincular-se da auditoria no Tasy: {error}",
            ) from error
        clear_start_analysis_decision(session, audit_number)
        refreshed_audits = get_audit_list_data(
            db_connection,
            nr_seq_analise=audit_number,
            current_username=username,
        )
        return {"audit": refreshed_audits[0] if refreshed_audits else None}
    finally:
        db_connection.close()


@router.post("/{audit_number}/finalize-analysis")
def finalize_audit_analysis(audit_number: int, connection: str = Query(...), session: dict = Depends(require_authenticated_connection)):
    db_connection = get_user_connection(connection, session)
    try:
        editability = get_audit_editability(db_connection, audit_number, session.get("username"))
        username = (session.get("username") or "").strip()
        if not editability.get("auditGroupSequence") or editability.get("responsibleUsername", "").upper() != username.upper():
            raise HTTPException(status_code=403, detail="Somente o auditor responsável pode finalizar esta análise.")
        message = finalize_audit(db_connection, audit_number, int(editability["responsibleGroup"]), username, int(session.get("establishment", 1)))
        clear_start_analysis_decision(session, audit_number)
        refreshed_audits = get_audit_list_data(
            db_connection,
            nr_seq_analise=audit_number,
            current_username=username,
        )
        return {"message": message, "audit": refreshed_audits[0] if refreshed_audits else None}
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=502, detail=f"Não foi possível finalizar a análise no Tasy: {error}") from error
    finally:
        db_connection.close()


@router.post("/{audit_number}/undo-finalize-analysis")
def undo_finalize_audit_analysis(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        editability = get_audit_editability(
            db_connection, audit_number, session.get("username")
        )
        username = (session.get("username") or "").strip()
        finalized_group_sequence = editability.get("finalizedGroupSequence")
        finalized_group_number = editability.get("finalizedGroupNumber")
        if not finalized_group_sequence or not finalized_group_number:
            raise HTTPException(
                status_code=403,
                detail="Você não possui uma finalização desta auditoria para desfazer.",
            )
        undo_finalize_audit(
            db_connection,
            audit_number,
            int(finalized_group_sequence),
            int(finalized_group_number),
            username,
            int(session.get("establishment", 1)),
        )
        refresh = get_audit_list_data(db_connection, nr_seq_analise=audit_number, current_username=username)
        return {"audit": refresh[0] if refresh else None}
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=502, detail=f"Não foi possível desfazer a finalização no Tasy: {error}") from error
    finally:
        db_connection.close()


@router.get("/beneficiary-search")
def search_audit_beneficiaries(
    name: str = Query(..., min_length=3, max_length=60),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        return search_beneficiaries(db_connection, name)
    finally:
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
    nr_id_transacao: int | None = Query(None),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        transaction_id = nr_id_transacao or session.get("audit_search_transaction_id")
        if transaction_id is None:
            raise HTTPException(
                status_code=409,
                detail="Execute uma pesquisa antes de abrir os detalhes da auditoria.",
            )
        beneficiary_data = get_beneficiary_data(
            db_connection, audit_number, transaction_id
        )
        if beneficiary_data is None:
            parameters = {
                "nr_seq_analise": audit_number,
                "nr_id_transacao": transaction_id,
            }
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
                    "queryTemplate": BENEFICIARY_DATA_SQL.strip(),
                    "queryWithParameters": render_sql_with_parameters(
                        BENEFICIARY_DATA_SQL.strip(), parameters
                    ),
                    "parameters": parameters,
                    "frontendSource": request.headers.get("X-Client-Source"),
                    "frontendAlertSource": request.headers.get("X-Client-Alert-Source"),
                },
            )
            raise HTTPException(
                status_code=404, detail="Beneficiário não encontrado para a análise"
            )
        return beneficiary_data
    finally:
        db_connection.close()


@router.get("/{audit_number}/technical-data")
def get_audit_technical_details(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        transaction_id = session.get("audit_search_transaction_id")
        if transaction_id is None:
            raise HTTPException(
                status_code=409,
                detail="Execute uma pesquisa antes de abrir os detalhes da auditoria.",
            )
        data = get_audit_technical_data(db_connection, audit_number, transaction_id)
        if data is None:
            raise HTTPException(
                status_code=404, detail="Dados técnicos não encontrados para a análise"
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


@router.get("/{audit_number}/billing-items")
def get_audit_billing_items(
    audit_number: int,
    background_tasks: BackgroundTasks,
    connection: str = Query(...),
    include_general_items: bool = Query(default=False),
    transaction_id: int | None = Query(default=None, ge=1),
    session: dict = Depends(require_authenticated_connection),
):
    started_at = perf_counter()
    db_connection = None
    try:
        db_connection = get_user_connection(connection, session)
        if not has_billing_items_source(db_connection, audit_number):
            raise HTTPException(
                status_code=409,
                detail=(
                    "Itens faturados indisponíveis: a análise ainda não foi "
                    "persistida na conta médica."
                ),
            )
        saved_transaction_id = session.get("audit_billing_transaction_id")
        if transaction_id and transaction_id != saved_transaction_id:
            raise HTTPException(
                status_code=409,
                detail="A transação de itens faturados não pertence à sessão atual.",
            )
        transaction_id = transaction_id or activate_billing_items(
            db_connection, audit_number, session["username"]
        )
        session["audit_billing_transaction_id"] = transaction_id
        general_items = (
            get_billing_general_items(db_connection, audit_number, transaction_id)
            if include_general_items
            else []
        )
        response = {
            "transactionId": transaction_id,
            "items": get_billing_items(
                db_connection, audit_number, transaction_id
            ),
            "generalItems": general_items,
            "includesGeneralItems": include_general_items,
            "header": (
                get_billing_header_data(db_connection, audit_number, transaction_id)
                if include_general_items
                else {}
            ),
        }
        record_log(
            "query",
            "billing_items",
            "Itens faturados carregados.",
            {
                "auditNumber": audit_number,
                "transactionId": transaction_id,
                "itemCount": len(response["items"]),
                "durationMs": round((perf_counter() - started_at) * 1000),
            },
        )
        schedule_endpoint_metric(
            background_tasks, connection, "/audits/:auditNumber/billing-items", "GET",
            round((perf_counter() - started_at) * 1000),
            result_count=len(response["items"]) + len(general_items),
        )
        return response
    except HTTPException as error:
        schedule_endpoint_metric(
            background_tasks, connection, "/audits/:auditNumber/billing-items", "GET",
            round((perf_counter() - started_at) * 1000), error=error,
        )
        raise
    except Exception as error:
        record_log(
            "error",
            "billing_items_failed",
            "Falha ao carregar itens faturados.",
            {
                "auditNumber": audit_number,
                "errorType": type(error).__name__,
                "error": str(error),
                "durationMs": round((perf_counter() - started_at) * 1000),
            },
        )
        schedule_endpoint_metric(
            background_tasks, connection, "/audits/:auditNumber/billing-items", "GET",
            round((perf_counter() - started_at) * 1000), error=error,
        )
        raise
    finally:
        if db_connection:
            db_connection.close()


@router.get("/{audit_number}/authorizations")
def get_authorizations(
    audit_number: int,
    nr_seq_guia: int | None = Query(None),
    nr_seq_conta: int | None = Query(None),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Consulta a autorização usando a guia materializada nos itens faturados."""
    db_connection = get_user_connection(connection, session)
    try:
        guide_number = nr_seq_guia
        if guide_number is None and nr_seq_conta is not None:
            guide_number = get_account_guide_number(
                db_connection, audit_number, nr_seq_conta
            )
        if guide_number is None:
            raise HTTPException(
                status_code=404, detail="Guia não encontrada para a conta selecionada"
            )
        return get_audit_authorizations(db_connection, guide_number)
    finally:
        db_connection.close()


@router.get("/{audit_number}/occurrences")
def get_occurrences(
    audit_number: int,
    nr_seq_conta: int = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Materializa e retorna as ocorrências/glosas da conta selecionada."""
    db_connection = get_user_connection(connection, session)
    try:
        activate_audit_occurrences(
            db_connection,
            audit_number,
            nr_seq_conta,
            session["username"],
        )
        return {
            "occurrences": get_audit_occurrences(
                db_connection, audit_number, nr_seq_conta
            )
        }
    finally:
        db_connection.close()


@router.get("/{audit_number}/protocol")
def get_protocol(
    audit_number: int,
    nr_seq_protocolo: int | None = Query(None),
    nr_seq_conta: int | None = Query(None),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        protocol_number = nr_seq_protocolo
        if protocol_number is None and nr_seq_conta is not None:
            protocol_number = get_account_protocol_number(
                db_connection, audit_number, nr_seq_conta
            )
        if protocol_number is None:
            raise HTTPException(
                status_code=404, detail="Protocolo não encontrado para a conta selecionada"
            )
        protocol = get_audit_protocol(db_connection, protocol_number)
        if protocol is None:
            raise HTTPException(status_code=404, detail="Protocolo não encontrado")
        return protocol
    finally:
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
            raise HTTPException(
                status_code=404, detail="CID principal não encontrado para a conta"
            )
        return cid
    finally:
        db_connection.close()


@router.get("/{audit_number}/account-honoraria")
def get_audit_account_honoraria(
    audit_number: int,
    nr_seq_conta: int = Query(...),
    nr_id_transacao: int = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Retorna os pagamentos profissionais vinculados aos procedimentos da conta."""
    db_connection = get_user_connection(connection, session)
    try:
        return {
            "items": get_account_honoraria(
                db_connection, audit_number, nr_id_transacao, nr_seq_conta
            )
        }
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
        try:
            ensure_audit_editable(
                db_connection,
                audit_number,
                session.get("username"),
                get_start_analysis_decision(session, audit_number),
            )
        except AuditReadOnlyError as error:
            raise HTTPException(status_code=409, detail=str(error)) from error
        saved_cid = update_account_audited_cid(
            db_connection,
            audit_number,
            nr_seq_conta,
            payload.cid.strip().upper(),
            session["username"],
        )
        if saved_cid is None:
            raise HTTPException(
                status_code=404, detail="Conta não encontrada para a auditoria"
            )
        account_cid = get_account_cid(db_connection, audit_number, nr_seq_conta)
        return {"auditedCid": account_cid["auditedCid"] if account_cid else ""}
    finally:
        db_connection.close()
