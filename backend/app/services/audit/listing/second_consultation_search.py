"""Regras da pesquisa de análises de segunda consulta."""

import json
from datetime import date, datetime
from time import perf_counter
from typing import Any

import oracledb

from app.services.audit.listing.audit_search_executor import execute_audit_search
from app.services.audit.listing.second_consultation_attendance_history import (
    enrich_attendance_intervals,
)
from app.services.audit.listing.second_consultation_cooperators import (
    enrich_account_cooperators,
)

from app.services.audit.listing.second_consultation_interval_classification import (
    classify_attendance_intervals,
)
from app.services.audit.listing.second_consultation_search_results import (
    count_selected_guides,
    count_unidentified_guide_accounts,
    count_unselected_guides,
    selected_audits,
    sort_second_consultation_audits,
)


def _attendance_candidates(
    connection: Any, filters: dict[str, Any], establishment: int
):
    """Localiza candidatos pelo atendimento antes de restringir a carga nativa."""
    start = date.fromisoformat(filters["date_from"])
    end = date.fromisoformat(filters["date_to"])
    provider_code = str(filters.get("provider_code") or "").strip() or None
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUD_SEG_CONS_BUSCA_PCK.OBTER_ANALISES_CANDIDATAS",
            [
                establishment,
                filters.get("nr_seq_analise"),
                provider_code,
                start,
                end,
                output,
            ],
        )
        result_cursor = output.getvalue()
        rows = result_cursor.fetchall()
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()
    missing_dates = {int(sequence) for sequence, value in rows if value is None}
    dates = [
        value.date() if isinstance(value, datetime) else value
        for _, value in rows
        if value is not None
    ]
    return (
        {int(sequence) for sequence, _ in rows},
        (min(dates), max(dates)) if dates else None,
        missing_dates,
    )


def _load_candidate_search_results(
    connection: Any,
    filters: dict[str, Any],
    username: str,
    establishment: int,
    profile_code: int | None,
    previous_transaction_id: int | None,
    metrics: dict[str, Any],
) -> tuple[int, list[dict[str, Any]]]:
    candidate_started = perf_counter()
    candidate_ids, analysis_window, missing_dates = _attendance_candidates(
        connection, filters, establishment
    )
    # Tasy requires a reference date; the final selection uses each account date.
    tasy_filters = {
        **filters,
        "attendance_interval_days_from": None,
        "attendance_interval_days_to": None,
        "attendance_interval_operator": None,
        "attendance_interval_days": None,
        "page_number": 1,
        "page_size": None,
        "page_only": False,
        "sort_criteria": [],
        "date_filter": "1",
        "provider_code": str(filters.get("provider_code") or "").strip() or None,
        "date_from": analysis_window[0].isoformat()
        if analysis_window
        else filters["date_from"],
        "date_to": analysis_window[1].isoformat()
        if analysis_window
        else filters["date_to"],
    }
    transaction_id, candidates, _, _ = execute_audit_search(
        connection,
        tasy_filters,
        username,
        establishment,
        profile_code,
        previous_transaction_id,
    )
    missing_from_result = missing_dates - {
        int(audit["nrSeqAnalise"]) for audit in candidates
    }
    if missing_from_result:
        cursor = connection.cursor()
        try:
            cursor.callproc(
                "INTERFACE_AUDITORIA_BUSCA_LISTAGEM_PCK.ANEXAR_SEGUNDA_CONSULTA_LOTE",
                [
                    json.dumps(sorted(missing_from_result)),
                    username,
                    establishment,
                    transaction_id,
                ],
            )
        finally:
            cursor.close()
        transaction_id, candidates, _, _ = execute_audit_search(
            connection,
            {**tasy_filters, "page_only": True},
            username,
            establishment,
            profile_code,
            transaction_id,
        )
    metrics["candidate_search_ms"] = round(
        (perf_counter() - candidate_started) * 1000, 2
    )
    metrics["candidate_analyses"] = len(candidate_ids)
    metrics["native_search_results"] = len(candidates)

    filter_started = perf_counter()
    candidates = [
        audit for audit in candidates if audit.get("nrSeqAnalise") in candidate_ids
    ]
    metrics["candidate_filter_ms"] = round((perf_counter() - filter_started) * 1000, 2)
    metrics["matched_analyses"] = len(candidates)
    return transaction_id, candidates


def _enrich_candidate_search_results(
    connection: Any,
    transaction_id: int,
    candidates: list[dict[str, Any]],
    filters: dict[str, Any],
    metrics: dict[str, Any],
) -> list[dict[str, Any]]:
    history_started = perf_counter()
    audits = enrich_attendance_intervals(
        connection,
        transaction_id,
        candidates,
        date.fromisoformat(filters["date_from"]),
        date.fromisoformat(filters["date_to"]),
    )
    metrics["history_enrichment_ms"] = round(
        (perf_counter() - history_started) * 1000, 2
    )

    classification_started = perf_counter()
    audits = classify_attendance_intervals(
        connection,
        audits,
        filters.get("attendance_interval_operator"),
        filters.get("attendance_interval_days"),
        filters.get("attendance_interval_days_from"),
        filters.get("attendance_interval_days_to"),
        include_unselected=True,
    )
    metrics["interval_classification_ms"] = round(
        (perf_counter() - classification_started) * 1000, 2
    )

    cooperators_started = perf_counter()
    enrich_account_cooperators(connection, audits)
    metrics["cooperator_enrichment_ms"] = round(
        (perf_counter() - cooperators_started) * 1000, 2
    )
    return audits


def _project_search_page(
    audits: list[dict[str, Any]],
    filters: dict[str, Any],
    metrics: dict[str, Any],
) -> tuple[list[dict[str, Any]], int]:
    projection_started = perf_counter()
    sorted_audits = sort_second_consultation_audits(
        selected_audits(audits), filters.get("sort_criteria")
    )
    page_number = filters.get("page_number", 1)
    page_size = filters.get("page_size")
    page = (
        sorted_audits
        if page_size is None
        else sorted_audits[(page_number - 1) * page_size : page_number * page_size]
    )
    metrics["projection_sort_page_ms"] = round(
        (perf_counter() - projection_started) * 1000, 2
    )
    metrics["selected_analyses"] = len(sorted_audits)
    metrics["selected_guides"] = count_selected_guides(audits)
    metrics["unselected_guides"] = count_unselected_guides(audits)
    metrics["unidentified_guides"] = count_unidentified_guide_accounts(audits)
    return page, len(sorted_audits)


def execute_second_consultation_search(
    connection: Any,
    filters: dict[str, Any],
    username: str,
    establishment: int,
    profile_code: int | None,
    previous_transaction_id: int | None,
    diagnostics: dict[str, Any] | None = None,
) -> tuple[int, list[dict[str, Any]], list[dict[str, Any]], int, float]:
    """Coordinates candidate retrieval, enrichment, and page projection."""
    pipeline_started = perf_counter()
    metrics = diagnostics if diagnostics is not None else {}
    if diagnostics is not None:
        diagnostics.clear()

    transaction_id, candidates = _load_candidate_search_results(
        connection,
        filters,
        username,
        establishment,
        profile_code,
        previous_transaction_id,
        metrics,
    )
    audits = _enrich_candidate_search_results(
        connection, transaction_id, candidates, filters, metrics
    )
    page, total_count = _project_search_page(audits, filters, metrics)
    metrics["pipeline_ms"] = round((perf_counter() - pipeline_started) * 1000, 2)
    return transaction_id, page, audits, total_count, metrics["pipeline_ms"]
