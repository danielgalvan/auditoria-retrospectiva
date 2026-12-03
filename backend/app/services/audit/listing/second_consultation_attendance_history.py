"""Oracle query orchestration for second consultation history."""

import json
from datetime import date
from typing import Any

import oracledb

from app.services.audit.listing.second_consultation_attendance_history_mapping import (
    AttendanceHistoryData,
    attach_previous_account_details,
    build_enriched_attendances,
    map_attendance_history_rows,
    map_related_attendance_rows,
)
from app.services.audit.listing.second_consultation_specialties import (
    get_current_provider_specialties,
)


def enrich_attendance_intervals(
    connection: Any,
    transaction_id: int,
    audits: list[dict[str, Any]],
    date_from: date | None = None,
    date_to: date | None = None,
) -> list[dict[str, Any]]:
    """Fetches history rows in batches and delegates response mapping."""
    if not any(audit.get("nrSeqAnalise") is not None for audit in audits):
        return _empty_history_results(audits)
    if len(audits) > 500:
        return [
            result
            for offset in range(0, len(audits), 500)
            for result in enrich_attendance_intervals(
                connection,
                transaction_id,
                audits[offset : offset + 500],
                date_from,
                date_to,
            )
        ]

    cursor = connection.cursor()
    try:
        audit_ids = json.dumps(
            [
                int(audit["nrSeqAnalise"])
                for audit in audits
                if audit.get("nrSeqAnalise") is not None
            ]
        )
        history_rows = _call_package_rows(
            cursor,
            "OBTER_HISTORICO",
            [transaction_id, date_from, date_to, audit_ids],
        )
        history = map_attendance_history_rows(history_rows)
        current_account_numbers = _current_account_numbers(history)
        related_cursors = _call_package_cursors(
            cursor,
            "OBTER_DETALHES_EM_LOTE",
            [
                json.dumps(sorted(history.previous_account_numbers)),
                json.dumps(current_account_numbers),
                transaction_id,
                date_from,
                date_to,
                audit_ids,
            ],
            5,
        )
        try:
            (
                details_cursor,
                procedures_cursor,
                authorizations_cursor,
                issues_cursor,
                current_guides_cursor,
            ) = related_cursors
            related = map_related_attendance_rows(
                details_cursor.fetchall(),
                procedures_cursor.fetchall(),
                authorizations_cursor.fetchall(),
                issues_cursor.fetchall(),
                current_guides_cursor.fetchall(),
            )
        finally:
            for related_cursor in related_cursors:
                related_cursor.close()
        attach_previous_account_details(history, related)
    finally:
        cursor.close()

    provider_ids = {
        provider_id
        for provider_ids_by_analysis in history.provider_sequences_by_analysis.values()
        for provider_id in provider_ids_by_analysis
    }
    specialties_by_provider = get_current_provider_specialties(connection, provider_ids)
    return build_enriched_attendances(audits, history, related, specialties_by_provider)


def _empty_history_results(audits: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [
        {
            **audit,
            "attendanceIntervalDays": None,
            "previousAttendances": [],
            "guideAuthorizations": [],
            "currentGuides": [],
            "currentAccountInconsistencies": [],
        }
        for audit in audits
    ]


def _current_account_numbers(history: AttendanceHistoryData) -> list[str]:
    return sorted(
        {
            account_number
            for account_numbers in history.current_account_numbers_by_analysis.values()
            for account_number in account_numbers
        },
        key=int,
    )


def _call_package_rows(
    cursor: Any, procedure: str, parameters: list[Any]
) -> list[tuple]:
    output = cursor.var(oracledb.CURSOR)
    cursor.callproc(
        f"INTERFACE_AUD_SEG_CONS_HIST_PCK.{procedure}", [*parameters, output]
    )
    result_cursor = output.getvalue()
    try:
        return result_cursor.fetchall()
    finally:
        result_cursor.close()


def _call_package_cursors(
    cursor: Any, procedure: str, parameters: list[Any], output_count: int
) -> list[Any]:
    outputs = [cursor.var(oracledb.CURSOR) for _ in range(output_count)]
    cursor.callproc(
        f"INTERFACE_AUD_SEG_CONS_HIST_PCK.{procedure}", [*parameters, *outputs]
    )
    result_cursors = [output.getvalue() for output in outputs]
    if any(result_cursor is None for result_cursor in result_cursors):
        for result_cursor in result_cursors:
            if result_cursor is not None:
                result_cursor.close()
        raise RuntimeError(f"O package {procedure} nao retornou todos os cursores.")
    return result_cursors
