"""Endpoints da pesquisa e ativação de auditorias."""

from secrets import token_urlsafe
from time import perf_counter

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Response

from app.schemas.audit.audit_search import AuditSearchPayload
from app.security.session import require_authenticated_connection
from app.services.observability.audit_event_logging import record_audit_event
from app.services.observability.performance_metrics import schedule_endpoint_metric
from app.services.audit.listing.audit_search_executor import execute_audit_search
from app.services.audit.listing.provider_search_data import search_providers
from app.services.auth.session.user_connection import managed_user_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)

_SEARCH_CACHE_KEY = "audit_searches"
_MAX_CACHED_SEARCHES = 8


def _get_cached_search(session: dict, search_id: str | None) -> dict:
    searches = session.get(_SEARCH_CACHE_KEY, {})
    cached_search = searches.get(search_id) if search_id else None
    if (
        not cached_search
        or cached_search.get("username") != session.get("username")
        or cached_search.get("establishment") != int(session.get("establishment", 1))
        or cached_search.get("profile_code") != session.get("profile_code")
    ):
        raise HTTPException(
            status_code=409,
            detail="A pesquisa expirou ou o perfil mudou. Execute a pesquisa novamente.",
        )
    searches[search_id] = searches.pop(search_id)
    return cached_search


@router.post("/search")
def search_audits(
    payload: AuditSearchPayload,
    background_tasks: BackgroundTasks,
    response: Response,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    started_at = perf_counter()
    metric_endpoint = "/audits/search"
    if payload.page_only:
        metric_endpoint += "/page"
    if payload.sort_criteria:
        metric_endpoint += "/custom-sort"
    try:
        if payload.page_only:
            cached_search = _get_cached_search(session, payload.search_id)
            filters = dict(cached_search["filters"])
            if payload.sort_criteria is not None:
                filters["sort_criteria"] = [
                    criterion.model_dump() for criterion in payload.sort_criteria
                ]
            previous_transaction_id = cached_search["transaction_id"]
            search_id = payload.search_id
        else:
            filters = payload.model_dump(
                exclude={"page_number", "page_size", "page_only", "search_id"}
            )
            previous_transaction_id = session.get("audit_search_transaction_id")
            search_id = token_urlsafe(24)

        filters.update(
            page_number=payload.page_number,
            page_size=payload.page_size,
            page_only=payload.page_only,
        )
        connection_setup_started = perf_counter()
        with managed_user_connection(connection, session) as db_connection:
            connection_ready_at = perf_counter()
            oracle_roundtrip_started = perf_counter()
            transaction_id, audits, _, total_count = execute_audit_search(
                db_connection,
                filters,
                session["username"],
                int(session.get("establishment", 1)),
                session.get("profile_code"),
                previous_transaction_id,
            )
            oracle_roundtrip_ms = round(
                (perf_counter() - oracle_roundtrip_started) * 1000, 2
            )
            session["audit_search_transaction_id"] = transaction_id
        connection_setup_ms = round(
            (connection_ready_at - connection_setup_started) * 1000, 2
        )

        if not payload.page_only:
            searches = session.setdefault(_SEARCH_CACHE_KEY, {})
            searches[search_id] = {
                "transaction_id": transaction_id,
                "filters": {
                    key: value
                    for key, value in filters.items()
                    if key not in {"page_number", "page_size", "page_only"}
                },
                "username": session["username"],
                "establishment": int(session.get("establishment", 1)),
                "profile_code": session.get("profile_code"),
            }
            while len(searches) > _MAX_CACHED_SEARCHES:
                searches.pop(next(iter(searches)))

        duration_before_audit_ms = round((perf_counter() - started_at) * 1000)
        audit_event_started = perf_counter()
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
            duration_ms=duration_before_audit_ms,
            result_count=len(audits),
        )
        audit_event_ms = round((perf_counter() - audit_event_started) * 1000, 2)
        duration_ms = round((perf_counter() - started_at) * 1000)
        response.headers["Server-Timing"] = (
            f"connection-setup;dur={connection_setup_ms}, "
            f"oracle-roundtrip;dur={oracle_roundtrip_ms}, "
            f"audit-event;dur={audit_event_ms}, "
            f"route;dur={duration_ms}"
        )
        schedule_endpoint_metric(
            background_tasks,
            connection,
            metric_endpoint,
            "POST",
            duration_ms,
            result_count=len(audits),
        )
        return {
            "transactionId": transaction_id,
            "searchId": search_id,
            "audits": audits,
            "totalCount": total_count,
            "pageNumber": payload.page_number,
            "pageSize": payload.page_size,
            "serverPaginated": payload.page_size is not None,
        }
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


@router.get("/provider-search")
def search_audit_providers(
    name: str = Query(..., min_length=3, max_length=60),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    with managed_user_connection(connection, session) as db_connection:
        return search_providers(
            db_connection, name, int(session.get("establishment", 1))
        )
