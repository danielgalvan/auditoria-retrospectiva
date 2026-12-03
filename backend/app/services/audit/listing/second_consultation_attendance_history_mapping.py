"""Enrichment and assembly of mapped second consultation attendance data."""

from typing import Any

from app.services.audit.listing.second_consultation_rules import (
    minimum_interval_by_analysis,
)
from app.services.audit.listing.second_consultation_attendance_history_rows import (
    AttendanceHistoryData,
    RelatedAttendanceData,
    empty_attendance_history,
    map_attendance_history_rows,
    map_related_attendance_cursors,
)

__all__ = [
    "AttendanceHistoryData",
    "RelatedAttendanceData",
    "empty_attendance_history",
    "map_attendance_history_rows",
    "map_related_attendance_cursors",
    "attach_previous_account_details",
    "build_enriched_attendances",
]


def attach_previous_account_details(
    history: AttendanceHistoryData,
    related: RelatedAttendanceData,
) -> None:
    for attendances in history.history_by_analysis.values():
        for attendance in attendances:
            account_number = attendance["accountNumber"]
            attendance.update(
                related.previous_details_by_account.get(account_number, {})
            )
            attendance["procedures"] = related.previous_procedures_by_account.get(
                account_number, []
            )
            attendance["authorizationRequests"] = (
                related.previous_authorizations_by_account.get(account_number, [])
            )


def build_enriched_attendances(
    audits: list[dict[str, Any]],
    history: AttendanceHistoryData,
    related: RelatedAttendanceData,
    specialties_by_provider: dict[int, list[dict[str, Any]]],
) -> list[dict[str, Any]]:
    interval_summaries = minimum_interval_by_analysis(
        (analysis_number, attendance["intervalDays"])
        for analysis_number, attendances in history.history_by_analysis.items()
        for attendance in attendances
    )
    enriched = []
    for audit in audits:
        sequence = audit.get("nrSeqAnalise")
        analysis_number = int(sequence) if sequence is not None else None
        account_numbers = (
            history.current_account_numbers_by_analysis.get(analysis_number, set())
            if analysis_number is not None
            else set()
        )
        enriched.append(
            {
                **audit,
                "attendanceIntervalDays": (
                    interval_summaries.get(analysis_number)
                    if analysis_number is not None
                    else None
                ),
                "previousAttendances": (
                    history.history_by_analysis.get(analysis_number, [])
                    if analysis_number is not None
                    else []
                ),
                "providerSpecialties": [
                    specialty
                    for provider_id in sorted(
                        history.provider_sequences_by_analysis.get(
                            analysis_number, set()
                        )
                    )
                    for specialty in specialties_by_provider.get(provider_id, [])
                ]
                if analysis_number is not None
                else [],
                "currentGuides": list(
                    history.current_guides_by_analysis.get(analysis_number, {}).values()
                )
                if analysis_number is not None
                else [],
                "currentAccountInconsistencies": [
                    {"accountNumber": account_number, **entry}
                    for account_number in sorted(account_numbers, key=int)
                    for entry in related.current_account_inconsistencies.get(
                        account_number, []
                    )
                ]
                if analysis_number is not None
                else [],
                "accountAttendanceDates": (
                    history.attendance_dates_by_analysis.get(analysis_number, {})
                    if analysis_number is not None
                    else {}
                ),
                "guideAuthorizations": (
                    related.guides_by_analysis.get(analysis_number, [])
                    if analysis_number is not None
                    else []
                ),
            }
        )
    return enriched
