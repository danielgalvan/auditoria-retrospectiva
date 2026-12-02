"""Consulta e montagem do histórico de atendimentos da Segunda Consulta."""

import json
from datetime import date, datetime
from typing import Any

import oracledb

from app.services.audit.listing.second_consultation_rules import minimum_interval_by_analysis
from app.services.audit.listing.second_consultation_specialties import (
    get_current_provider_specialties,
)


def enrich_attendance_intervals(
    connection: Any, transaction_id: int, audits: list[dict[str, Any]],
    date_from: date | None = None, date_to: date | None = None,
) -> list[dict[str, Any]]:
    """Inclui todos os atendimentos anteriores do mesmo prestador e beneficiário."""
    if not any(audit.get("nrSeqAnalise") is not None for audit in audits):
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
    if len(audits) > 500:
        return [
            result
            for offset in range(0, len(audits), 500)
            for result in enrich_attendance_intervals(
                connection, transaction_id, audits[offset:offset + 500], date_from, date_to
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
        history_by_analysis: dict[int, list[dict[str, Any]]] = {}
        current_guides_by_analysis: dict[int, dict[tuple[str, Any], dict[str, Any]]] = {}
        attendance_dates_by_analysis: dict[int, dict[str, str]] = {}
        current_account_numbers_by_analysis: dict[int, set[str]] = {}
        provider_sequences_by_analysis: dict[int, set[int]] = {}
        previous_account_numbers: set[int] = set()
        for (
            sequence,
            current_account,
            current_guide,
            current_date,
            previous_account,
            guide_number,
            previous_guide_sequence,
            previous_date,
            previous_analysis,
            current_guide_sequence,
            current_provider,
            current_beneficiary,
            interval_days,
        ) in history_rows:
            current_account_numbers_by_analysis.setdefault(int(sequence), set()).add(
                str(current_account)
            )
            if current_provider is not None:
                provider_sequences_by_analysis.setdefault(int(sequence), set()).add(
                    int(current_provider)
                )
            guides = current_guides_by_analysis.setdefault(int(sequence), {})
            fallback_key = (
                json.dumps([str(current_provider), str(current_beneficiary), str(current_guide).strip()], ensure_ascii=False)
                if current_guide_sequence is None and current_provider is not None
                and current_beneficiary is not None and current_guide is not None and str(current_guide).strip()
                else None
            )
            guide_key = (("guide", current_guide_sequence) if current_guide_sequence is not None
                         else ("fallback", fallback_key) if fallback_key is not None
                         else ("account", current_account))
            guide = guides.setdefault(guide_key, {
                "guideSequence": current_guide_sequence,
                "guideNumber": str(current_guide).strip() if current_guide is not None else "",
                "accountNumbers": [],
                **({"fallbackKey": fallback_key} if fallback_key is not None else {}),
            })
            account_number = str(current_account)
            if current_date is not None:
                attendance_dates_by_analysis.setdefault(int(sequence), {})[account_number] = _format_display_date(current_date)
            if account_number not in guide["accountNumbers"]:
                guide["accountNumbers"].append(account_number)
            if previous_date is None:
                continue
            if previous_account is not None:
                previous_account_numbers.add(int(previous_account))
            previous_attendance = {
                "guideNumber": guide_number,
                "guideSequence": previous_guide_sequence,
                "attendanceDate": _format_display_date(previous_date),
                "attendanceDateTime": _format_display_datetime(previous_date),
                "intervalDays": int(interval_days),
                "analysisNumber": previous_analysis,
                "accountNumber": str(previous_account),
                "currentAccountNumber": str(current_account),
                "currentGuideNumber": str(current_guide) if current_guide is not None else "",
                "currentAttendanceDate": _format_display_date(current_date),
                "currentAttendanceDateTime": _format_display_datetime(current_date),
            }
            history_by_analysis.setdefault(int(sequence), []).append(previous_attendance)

        previous_details_by_account: dict[str, dict[str, Any]] = {}
        previous_procedures_by_account: dict[str, list[dict[str, Any]]] = {}
        previous_authorizations_by_account: dict[str, list[dict[str, str]]] = {}
        current_account_inconsistencies: dict[str, list[dict[str, str]]] = {}
        guides_by_analysis: dict[int, list[dict[str, str]]] = {}
        ordered_previous_account_numbers = sorted(previous_account_numbers)
        current_account_numbers = sorted(
            {
                account_number
                for account_numbers in current_account_numbers_by_analysis.values()
                for account_number in account_numbers
            },
            key=int,
        )
        related_cursors = _call_package_cursors(
            cursor,
            "OBTER_DETALHES_EM_LOTE",
            [
                json.dumps(ordered_previous_account_numbers),
                json.dumps(current_account_numbers),
                transaction_id,
                date_from,
                date_to,
                audit_ids,
            ],
            5,
        )
        try:
            details_cursor, procedures_cursor, authorizations_cursor, issues_cursor, current_guides_cursor = related_cursors
            for (
                account_number,
                executor_name,
                cid_code,
                cid_description,
                total_amount,
                glossed_amount,
                beneficiary_name,
                account_guide,
                provider_guide,
                provider_tiss_guide,
                operator_guide,
                protocol_number,
            ) in details_cursor.fetchall():
                previous_details_by_account[str(account_number)] = {
                    "executorName": str(executor_name or "").strip(),
                    "cidCode": str(cid_code or "").strip(),
                    "cidDescription": str(cid_description or "").strip(),
                    "totalAmount": float(total_amount) if total_amount is not None else None,
                    "glossedAmount": float(glossed_amount) if glossed_amount is not None else None,
                    "beneficiaryName": str(beneficiary_name or "").strip(),
                    "guideNumber": str(account_guide or "").strip(),
                    "providerGuideCode": str(provider_guide or "").strip(),
                    "providerTissGuideNumber": str(provider_tiss_guide or "").strip(),
                    "operatorTissGuideNumber": str(operator_guide or "").strip(),
                    "providerGuideNumber": str(
                        provider_tiss_guide or provider_guide or ""
                    ).strip(),
                    "operatorGuideNumber": str(operator_guide or "").strip(),
                    "protocolNumber": str(protocol_number or "").strip(),
                }

            for (
                account_number,
                code,
                description,
                amount,
                released_amount,
                glossed_amount,
                payment_status,
            ) in procedures_cursor.fetchall():
                previous_procedures_by_account.setdefault(str(account_number), []).append(
                    {
                        "code": str(code or "").strip(),
                        "description": str(description or "").strip(),
                        "amount": float(amount) if amount is not None else None,
                        "releasedAmount": (
                            float(released_amount) if released_amount is not None else None
                        ),
                        "glossedAmount": (
                            float(glossed_amount) if glossed_amount is not None else None
                        ),
                        "paymentStatus": str(payment_status or "").strip(),
                    }
                )

            for account_number, authorization, request_number in authorizations_cursor.fetchall():
                entry = {
                    "authorization": str(authorization or "").strip(),
                    "requestNumber": str(request_number or "").strip(),
                }
                if entry["authorization"] or entry["requestNumber"]:
                    values = previous_authorizations_by_account.setdefault(
                        str(account_number), []
                    )
                    if entry not in values:
                        values.append(entry)

            for (
                account_number,
                issue_type,
                code,
                description,
                observation,
                rule_number,
            ) in issues_cursor.fetchall():
                entry = {
                    "type": str(issue_type or "").strip(),
                    "code": str(code or "").strip(),
                    "description": str(description or "").strip(),
                    "observation": str(observation or "").strip(),
                    "ruleNumber": str(rule_number or "").strip(),
                }
                values = current_account_inconsistencies.setdefault(
                    str(account_number), []
                )
                if entry not in values:
                    values.append(entry)

            for sequence, guide_number, authorization, request_number, account_number in current_guides_cursor.fetchall():
                guides_by_analysis.setdefault(int(sequence), []).append(
                    {
                        "guideNumber": str(guide_number).strip() if guide_number is not None else "",
                        "authorization": str(authorization).strip() if authorization is not None else "",
                        "requestNumber": str(request_number) if request_number is not None else "",
                        "accountNumber": str(account_number),
                    }
                )
        finally:
            for related_cursor in related_cursors:
                related_cursor.close()

        for history in history_by_analysis.values():
            for attendance in history:
                account_number = attendance["accountNumber"]
                attendance.update(previous_details_by_account.get(account_number, {}))
                attendance["procedures"] = previous_procedures_by_account.get(account_number, [])
                attendance["authorizationRequests"] = (
                    previous_authorizations_by_account.get(account_number, [])
                )

    finally:
        cursor.close()

    interval_summary_by_analysis = minimum_interval_by_analysis(
        (analysis_number, attendance["intervalDays"])
        for analysis_number, attendances in history_by_analysis.items()
        for attendance in attendances
    )
    provider_ids = {
        provider_sequence
        for sequences in provider_sequences_by_analysis.values()
        for provider_sequence in sequences
    }
    specialties_by_provider = get_current_provider_specialties(connection, provider_ids)
    enriched = []
    for audit in audits:
        sequence = audit.get("nrSeqAnalise")
        previous_attendances = (
            history_by_analysis.get(int(sequence), []) if sequence is not None else []
        )
        enriched.append(
            {
                **audit,
                "attendanceIntervalDays": (
                    interval_summary_by_analysis.get(int(sequence))
                    if sequence is not None
                    else None
                ),
                "previousAttendances": previous_attendances,
                "providerSpecialties": [
                    specialty
                    for provider_sequence in sorted(
                        provider_sequences_by_analysis.get(int(sequence), set())
                    )
                    for specialty in specialties_by_provider.get(provider_sequence, [])
                ]
                if sequence is not None
                else [],
                "currentGuides": list(current_guides_by_analysis.get(int(sequence), {}).values()) if sequence is not None else [],
                "currentAccountInconsistencies": [
                    {
                        "accountNumber": account_number,
                        **entry,
                    }
                    for account_number in sorted(
                        current_account_numbers_by_analysis.get(int(sequence), set()),
                        key=int,
                    )
                    for entry in current_account_inconsistencies.get(account_number, [])
                ]
                if sequence is not None
                else [],
                "accountAttendanceDates": attendance_dates_by_analysis.get(int(sequence), {}) if sequence is not None else {},
                "guideAuthorizations": (
                    guides_by_analysis.get(int(sequence), []) if sequence is not None else []
                ),
            }
        )
    return enriched


def _format_display_date(value: date | datetime) -> str:
    display_date = value.date() if isinstance(value, datetime) else value
    return display_date.strftime("%d/%m/%Y")


def _format_display_datetime(value: date | datetime) -> str:
    return value.strftime("%d/%m/%Y %H:%M:%S") if isinstance(value, datetime) else _format_display_date(value)


def _call_package_rows(cursor: Any, procedure: str, parameters: list[Any]) -> list[tuple]:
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
        raise RuntimeError(f"O package {procedure} não retornou todos os cursores.")
    return result_cursors
