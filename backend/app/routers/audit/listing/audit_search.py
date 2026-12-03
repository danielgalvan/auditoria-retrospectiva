"""Endpoints da pesquisa e ativação de auditorias."""

from time import perf_counter

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Response

from app.schemas.audit.audit_search import AuditSearchPayload
from app.security.audit_area_access import (
    can_access_audit_area,
    require_audit_area_access,
)
from app.security.session import require_authenticated_connection
from app.services.audit.items.second_consultation_group_access import (
    has_active_second_consultation_group_access,
)
from app.services.audit.listing.audit_search_executor import execute_audit_search
from app.services.audit.listing.audit_search_timing import (
    build_search_server_timing_header,
)
from app.services.audit.listing.audit_search_session import (
    prepare_search_context,
    store_search_context,
)
from app.services.audit.listing.provider_search_data import search_providers
from app.services.audit.listing.second_consultation_search import (
    count_selected_guides,
    count_unselected_guides,
    count_unidentified_guide_accounts,
    execute_second_consultation_search,
    sort_second_consultation_audits,
    selected_audits,
)
from app.services.auth.session.user_connection import managed_user_connection
from app.services.observability.audit_event_logging import record_audit_event
from app.services.observability.performance_metrics import schedule_endpoint_metric

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


def _require_second_consultation_group_access(
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    with managed_user_connection(connection, session) as db_connection:
        allowed = has_active_second_consultation_group_access(
            db_connection,
            int(session.get("establishment", 1)),
            session.get("username"),
            session.get("profile_role"),
        )
    if not allowed:
        raise HTTPException(
            status_code=403,
            detail="Somente auditores ativos do grupo de 2ª Consulta podem acessar esta área.",
        )
    return session


@router.get("/second-consultation/access")
def get_second_consultation_access(
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    with managed_user_connection(connection, session) as db_connection:
        allowed = has_active_second_consultation_group_access(
            db_connection,
            int(session.get("establishment", 1)),
            session.get("username"),
            session.get("profile_role"),
        )
    return {"canView": allowed}


@router.get("/access")
def get_audit_area_access(
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    return {"canView": can_access_audit_area(connection, session)}


def _search_audits(
    payload: AuditSearchPayload,
    background_tasks: BackgroundTasks,
    response: Response,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
    forced_group_role: str | None = None,
):
    started_at = perf_counter()
    is_second_consultation = forced_group_role == "S"
    second_consultation_diagnostics: dict[str, int | float] = {}
    endpoint = (
        "/audits/second-consultation/search"
        if forced_group_role == "S"
        else "/audits/search"
    )
    metric_endpoint = endpoint
    if payload.page_only:
        metric_endpoint += "/page"
    if payload.sort_criteria:
        metric_endpoint += "/custom-sort"
    try:
        (
            filters,
            previous_transaction_id,
            search_id,
            cached_search,
        ) = prepare_search_context(payload, session, forced_group_role)
        cached_audits = None
        if payload.page_only and is_second_consultation:
            transaction_id = cached_search["transaction_id"]
            cached_audits = cached_search["audits"]
            projection_started = perf_counter()
            sorted_audits = sort_second_consultation_audits(
                selected_audits(cached_audits), filters.get("sort_criteria")
            )
            total_count = len(sorted_audits)
            second_consultation_diagnostics.update(
                {
                    "projection_sort_page_ms": round(
                        (perf_counter() - projection_started) * 1000, 2
                    ),
                    "candidate_analyses": len(cached_audits),
                    "selected_analyses": total_count,
                }
            )
            start = (payload.page_number - 1) * (payload.page_size or total_count)
            audits = (
                sorted_audits
                if payload.page_size is None
                else sorted_audits[start : start + payload.page_size]
            )
            connection_setup_ms = 0
            search_execution_ms = 0
        else:
            connection_setup_started = perf_counter()
            with managed_user_connection(connection, session) as db_connection:
                connection_ready_at = perf_counter()
                if is_second_consultation:
                    (
                        transaction_id,
                        audits,
                        cached_audits,
                        total_count,
                        search_execution_ms,
                    ) = execute_second_consultation_search(
                        db_connection,
                        filters,
                        session["username"],
                        int(session.get("establishment", 1)),
                        session.get("profile_code"),
                        previous_transaction_id,
                        second_consultation_diagnostics,
                    )
                else:
                    oracle_roundtrip_started = perf_counter()
                    transaction_id, audits, _, total_count = execute_audit_search(
                        db_connection,
                        filters,
                        session["username"],
                        int(session.get("establishment", 1)),
                        session.get("profile_code"),
                        previous_transaction_id,
                    )
                    search_execution_ms = round(
                        (perf_counter() - oracle_roundtrip_started) * 1000, 2
                    )
                session["audit_search_transaction_id"] = transaction_id
            connection_setup_ms = round(
                (connection_ready_at - connection_setup_started) * 1000, 2
            )

        if not payload.page_only:
            store_search_context(
                session,
                search_id,
                transaction_id,
                filters,
                cached_audits if is_second_consultation else None,
            )

        duration_before_audit_ms = round((perf_counter() - started_at) * 1000)
        audit_event_started = perf_counter()
        record_audit_event(
            connection,
            session,
            category="ACCESS",
            action=(
                "second_consultation_search_performed"
                if forced_group_role == "S"
                else "audit_search_performed"
            ),
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type=(
                "SECOND_CONSULTATION_SEARCH"
                if forced_group_role == "S"
                else "AUDIT_SEARCH"
            ),
            http_method="POST",
            endpoint=endpoint,
            http_status=200,
            duration_ms=duration_before_audit_ms,
            result_count=len(audits),
        )
        audit_event_ms = round((perf_counter() - audit_event_started) * 1000, 2)
        duration_ms = round((perf_counter() - started_at) * 1000)
        response.headers["Server-Timing"] = build_search_server_timing_header(
            is_second_consultation=is_second_consultation,
            is_cached_page=payload.page_only,
            connection_setup_ms=connection_setup_ms,
            search_execution_ms=search_execution_ms,
            audit_event_ms=audit_event_ms,
            route_ms=duration_ms,
            diagnostics=second_consultation_diagnostics,
        )
        schedule_endpoint_metric(
            background_tasks,
            connection,
            metric_endpoint,
            "POST",
            duration_ms,
            result_count=len(audits),
        )
        result = {
            "transactionId": transaction_id,
            "searchId": search_id,
            "audits": audits,
            "totalCount": total_count,
            "pageNumber": payload.page_number,
            "pageSize": payload.page_size,
            "serverPaginated": payload.page_size is not None,
        }
        if is_second_consultation:
            result["selectedGuideCount"] = count_selected_guides(cached_audits or [])
            result["unselectedGuideCount"] = count_unselected_guides(
                cached_audits or []
            )
            result["unidentifiedGuideAccountCount"] = count_unidentified_guide_accounts(
                cached_audits or []
            )
        return result
    except ValueError as error:
        schedule_endpoint_metric(
            background_tasks,
            connection,
            metric_endpoint,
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
            metric_endpoint,
            "POST",
            round((perf_counter() - started_at) * 1000),
            error=error,
        )
        raise


@router.post("/search", dependencies=[Depends(require_audit_area_access)])
def search_audits(
    payload: AuditSearchPayload,
    background_tasks: BackgroundTasks,
    response: Response,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    return _search_audits(payload, background_tasks, response, connection, session)


@router.post(
    "/second-consultation/search",
    dependencies=[Depends(_require_second_consultation_group_access)],
)
def search_second_consultation_audits(
    payload: AuditSearchPayload,
    background_tasks: BackgroundTasks,
    response: Response,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    return _search_audits(
        payload,
        background_tasks,
        response,
        connection,
        session,
        forced_group_role="S",
    )


@router.get("/provider-search", dependencies=[Depends(require_audit_area_access)])
def search_audit_providers(
    name: str = Query(..., min_length=3, max_length=60),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    with managed_user_connection(connection, session) as db_connection:
        return search_providers(
            db_connection, name, int(session.get("establishment", 1))
        )
