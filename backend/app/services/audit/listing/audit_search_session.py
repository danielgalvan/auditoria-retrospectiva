"""Estado temporário, validação de datas e paginação das pesquisas de auditoria."""

from datetime import date
from secrets import token_urlsafe

from fastapi import HTTPException

from app.schemas.audit.audit_search import AuditSearchPayload

_SEARCH_CACHE_KEY = "audit_searches"
_MAX_CACHED_SEARCHES = 8


def get_cached_search(
    session: dict,
    search_id: str | None,
    expected_group_role: str | None = None,
) -> dict:
    searches = session.get(_SEARCH_CACHE_KEY, {})
    cached_search = searches.get(search_id) if search_id else None
    if (
        not cached_search
        or cached_search.get("username") != session.get("username")
        or cached_search.get("establishment") != int(session.get("establishment", 1))
        or cached_search.get("profile_code") != session.get("profile_code")
        or (
            expected_group_role is not None
            and cached_search.get("filters", {}).get("group_role")
            != expected_group_role
        )
    ):
        raise HTTPException(
            status_code=409,
            detail="A pesquisa expirou ou o perfil mudou. Execute a pesquisa novamente.",
        )
    searches[search_id] = searches.pop(search_id)
    return cached_search


def validate_second_consultation_period(payload: AuditSearchPayload) -> None:
    if payload.page_only:
        return

    supported_date_filters = {
        "receivedDate",
        "startDate",
        "endDate",
        "deadlineDate",
        "1",
        "2",
        "4",
        "5",
    }
    if (
        payload.date_filter not in supported_date_filters
        or not payload.date_from
        or not payload.date_to
    ):
        raise HTTPException(
            status_code=422,
            detail="Informe a data de referência e o período da pesquisa.",
        )

    try:
        start_date = date.fromisoformat(payload.date_from)
        end_date = date.fromisoformat(payload.date_to)
    except ValueError as error:
        raise HTTPException(
            status_code=422,
            detail="Informe datas válidas para o período da pesquisa.",
        ) from error

    if end_date < start_date:
        raise HTTPException(
            status_code=422,
            detail="A data final deve ser igual ou posterior à data inicial.",
        )


def prepare_search_context(
    payload: AuditSearchPayload, session: dict, forced_group_role: str | None
) -> tuple[dict, int | None, str, dict | None]:
    cached_search = None
    if payload.page_only:
        cached_search = get_cached_search(
            session,
            payload.search_id,
            expected_group_role=forced_group_role,
        )
        if forced_group_role == "S" and "audits" not in cached_search:
            raise HTTPException(
                status_code=409,
                detail="A pesquisa expirou. Execute a pesquisa novamente.",
            )
        filters = dict(cached_search["filters"])
        if payload.sort_criteria is not None:
            filters["sort_criteria"] = [
                criterion.model_dump() for criterion in payload.sort_criteria
            ]
        previous_transaction_id = cached_search["transaction_id"]
        search_id = payload.search_id
    else:
        if forced_group_role == "S":
            validate_second_consultation_period(payload)
        filters = payload.model_dump(
            exclude={"page_number", "page_size", "page_only", "search_id"}
        )
        previous_transaction_id = session.get("audit_search_transaction_id")
        search_id = token_urlsafe(24)

    if forced_group_role is not None:
        filters["group_role"] = forced_group_role
        filters["status_codes"] = []
        filters["analysis_situation"] = 0

    filters.update(
        page_number=payload.page_number,
        page_size=payload.page_size,
        page_only=payload.page_only,
    )
    return filters, previous_transaction_id, search_id, cached_search


def store_search_context(
    session: dict,
    search_id: str,
    transaction_id: int,
    filters: dict,
    cached_audits: list[dict] | None = None,
) -> None:
    searches = session.setdefault(_SEARCH_CACHE_KEY, {})
    cached_search = {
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
    if cached_audits is not None:
        cached_search["audits"] = cached_audits
    searches[search_id] = cached_search
    while len(searches) > _MAX_CACHED_SEARCHES:
        searches.pop(next(iter(searches)))
