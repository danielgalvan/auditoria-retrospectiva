"""Mapping of Oracle cursor rows for second consultation attendance history."""

import json
from dataclasses import dataclass, field
from datetime import date, datetime
from typing import Any


@dataclass(slots=True)
class AttendanceHistoryData:
    history_by_analysis: dict[int, list[dict[str, Any]]] = field(default_factory=dict)
    current_guides_by_analysis: dict[int, dict[tuple[str, Any], dict[str, Any]]] = (
        field(default_factory=dict)
    )
    attendance_dates_by_analysis: dict[int, dict[str, str]] = field(
        default_factory=dict
    )
    current_account_numbers_by_analysis: dict[int, set[str]] = field(
        default_factory=dict
    )
    provider_sequences_by_analysis: dict[int, set[int]] = field(default_factory=dict)
    previous_account_numbers: set[int] = field(default_factory=set)


@dataclass(slots=True)
class RelatedAttendanceData:
    previous_details_by_account: dict[str, dict[str, Any]] = field(default_factory=dict)
    previous_procedures_by_account: dict[str, list[dict[str, Any]]] = field(
        default_factory=dict
    )
    previous_authorizations_by_account: dict[str, list[dict[str, str]]] = field(
        default_factory=dict
    )
    current_account_inconsistencies: dict[str, list[dict[str, str]]] = field(
        default_factory=dict
    )
    guides_by_analysis: dict[int, list[dict[str, str]]] = field(default_factory=dict)


def map_attendance_history_rows(
    rows: list[tuple],
) -> AttendanceHistoryData:
    history = AttendanceHistoryData()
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
    ) in rows:
        analysis_number = int(sequence)
        account_number = str(current_account)
        history.current_account_numbers_by_analysis.setdefault(
            analysis_number, set()
        ).add(account_number)
        if current_provider is not None:
            history.provider_sequences_by_analysis.setdefault(
                analysis_number, set()
            ).add(int(current_provider))

        guides = history.current_guides_by_analysis.setdefault(analysis_number, {})
        fallback_key = (
            json.dumps(
                [
                    str(current_provider),
                    str(current_beneficiary),
                    str(current_guide).strip(),
                ],
                ensure_ascii=False,
            )
            if current_guide_sequence is None
            and current_provider is not None
            and current_beneficiary is not None
            and current_guide is not None
            and str(current_guide).strip()
            else None
        )
        if current_guide_sequence is not None:
            guide_key = ("guide", current_guide_sequence)
        elif fallback_key is not None:
            guide_key = ("fallback", fallback_key)
        else:
            guide_key = ("account", current_account)
        guide = guides.setdefault(
            guide_key,
            {
                "guideSequence": current_guide_sequence,
                "guideNumber": (
                    str(current_guide).strip() if current_guide is not None else ""
                ),
                "accountNumbers": [],
                **({"fallbackKey": fallback_key} if fallback_key is not None else {}),
            },
        )
        if current_date is not None:
            history.attendance_dates_by_analysis.setdefault(analysis_number, {})[
                account_number
            ] = _format_display_date(current_date)
        if account_number not in guide["accountNumbers"]:
            guide["accountNumbers"].append(account_number)
        if previous_date is None:
            continue

        if previous_account is not None:
            history.previous_account_numbers.add(int(previous_account))
        previous_attendance = {
            "guideNumber": guide_number,
            "guideSequence": previous_guide_sequence,
            "attendanceDate": _format_display_date(previous_date),
            "attendanceDateTime": _format_display_datetime(previous_date),
            "intervalDays": int(interval_days),
            "analysisNumber": previous_analysis,
            "accountNumber": str(previous_account),
            "currentAccountNumber": account_number,
            "currentGuideNumber": (
                str(current_guide) if current_guide is not None else ""
            ),
            "currentAttendanceDate": _format_display_date(current_date),
            "currentAttendanceDateTime": _format_display_datetime(current_date),
        }
        history.history_by_analysis.setdefault(analysis_number, []).append(
            previous_attendance
        )
    return history


def map_related_attendance_rows(
    details_rows: list[tuple],
    procedures_rows: list[tuple],
    authorization_rows: list[tuple],
    issues_rows: list[tuple],
    current_guide_rows: list[tuple],
) -> RelatedAttendanceData:
    related = RelatedAttendanceData()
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
    ) in details_rows:
        related.previous_details_by_account[str(account_number)] = {
            "executorName": str(executor_name or "").strip(),
            "cidCode": str(cid_code or "").strip(),
            "cidDescription": str(cid_description or "").strip(),
            "totalAmount": float(total_amount) if total_amount is not None else None,
            "glossedAmount": (
                float(glossed_amount) if glossed_amount is not None else None
            ),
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
    ) in procedures_rows:
        related.previous_procedures_by_account.setdefault(
            str(account_number), []
        ).append(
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

    for account_number, authorization, request_number in authorization_rows:
        entry = {
            "authorization": str(authorization or "").strip(),
            "requestNumber": str(request_number or "").strip(),
        }
        if entry["authorization"] or entry["requestNumber"]:
            values = related.previous_authorizations_by_account.setdefault(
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
    ) in issues_rows:
        entry = {
            "type": str(issue_type or "").strip(),
            "code": str(code or "").strip(),
            "description": str(description or "").strip(),
            "observation": str(observation or "").strip(),
            "ruleNumber": str(rule_number or "").strip(),
        }
        values = related.current_account_inconsistencies.setdefault(
            str(account_number), []
        )
        if entry not in values:
            values.append(entry)

    for (
        sequence,
        guide_number,
        authorization,
        request_number,
        account_number,
    ) in current_guide_rows:
        related.guides_by_analysis.setdefault(int(sequence), []).append(
            {
                "guideNumber": (
                    str(guide_number).strip() if guide_number is not None else ""
                ),
                "authorization": (
                    str(authorization).strip() if authorization is not None else ""
                ),
                "requestNumber": (
                    str(request_number) if request_number is not None else ""
                ),
                "accountNumber": str(account_number),
            }
        )
    return related


def _format_display_date(value: date | datetime) -> str:
    display_date = value.date() if isinstance(value, datetime) else value
    return display_date.strftime("%d/%m/%Y")


def _format_display_datetime(value: date | datetime) -> str:
    return (
        value.strftime("%d/%m/%Y %H:%M:%S")
        if isinstance(value, datetime)
        else _format_display_date(value)
    )
