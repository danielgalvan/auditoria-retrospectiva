"""Server-Timing header builder for audit searches."""

from typing import Any


def build_search_server_timing_header(
    *,
    is_second_consultation: bool,
    is_cached_page: bool,
    connection_setup_ms: int | float,
    search_execution_ms: int | float,
    audit_event_ms: int | float,
    route_ms: int | float,
    diagnostics: dict[str, Any],
) -> str:
    search_metric = (
        "second-consultation-cache-page"
        if is_second_consultation and is_cached_page
        else "second-consultation-pipeline"
        if is_second_consultation
        else "oracle-roundtrip"
    )
    server_timing = [
        f"connection-setup;dur={connection_setup_ms}",
        f"{search_metric};dur={search_execution_ms}",
        f"audit-event;dur={audit_event_ms}",
        f"route;dur={route_ms}",
    ]
    if is_second_consultation:
        for metric_name, key in (
            ("second-candidate-search", "candidate_search_ms"),
            ("second-candidate-filter", "candidate_filter_ms"),
            ("second-history-enrichment", "history_enrichment_ms"),
            ("second-interval-classification", "interval_classification_ms"),
            ("second-cooperator-enrichment", "cooperator_enrichment_ms"),
            ("second-projection-sort-page", "projection_sort_page_ms"),
        ):
            if key in diagnostics:
                server_timing.append(f"{metric_name};dur={diagnostics[key]}")
        count_keys = (
            "candidate_analyses",
            "native_search_results",
            "matched_analyses",
            "selected_analyses",
            "selected_guides",
            "unselected_guides",
            "unidentified_guides",
        )
        count_description = ";".join(
            f"{key}={diagnostics[key]}" for key in count_keys if key in diagnostics
        )
        if count_description:
            server_timing.append(
                f'second-consultation-counts;desc="{count_description}"'
            )
    return ", ".join(server_timing)
