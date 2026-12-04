"""Projeção, totalização e ordenação dos resultados da Segunda Consulta."""

import unicodedata
from datetime import datetime
from typing import Any

_SORT_FIELDS = {
    "status": "status",
    "auditNumber": "nrSeqAnalise",
    "responsible": "responsible",
    "batch": "batch",
    "providerProtocolNumber": "providerProtocolNumber",
    "batchProtocol": "protocol",
    "operatorGuide": "operatorGuide",
    "accountType": "accountType",
    "guideType": "type",
    "group": "group",
    "providerCode": "providerCode",
    "provider": "provider",
    "beneficiary": "beneficiary",
    "cardNumber": "cardNumber",
    "receivedDate": "receivedDate",
    "attendanceDate": "attendanceDate",
    "startDate": "startDate",
    "releasedDate": "endDate",
    "analysisDeadline": "analysisDeadline",
    "calculatedValue": "calculatedValue",
    "discountedValue": "discountedValue",
    "releasedValue": "releasedValue",
    "analysisOrigin": "analysisOrigin",
    "beneficiaryType": "beneficiaryType",
}
_DATE_COLUMNS = {
    "receivedDate",
    "attendanceDate",
    "startDate",
    "releasedDate",
    "analysisDeadline",
}
_NUMBER_COLUMNS = {
    "auditNumber",
    "batch",
    "providerCode",
    "operatorGuide",
    "batchProtocol",
    "providerProtocolNumber",
    "calculatedValue",
    "discountedValue",
    "releasedValue",
}


def count_selected_guides(audits: list[dict[str, Any]]) -> int:
    """Retorna o totalizador calculado pelo package de busca Oracle."""
    return _oracle_guide_count(audits, "selected")


def count_unselected_guides(audits: list[dict[str, Any]]) -> int:
    """Retorna o totalizador calculado pelo package de busca Oracle."""
    return _oracle_guide_count(audits, "unselected")


def count_unidentified_guide_accounts(audits: list[dict[str, Any]]) -> int:
    """Retorna contas sem guia identificável, calculadas pelo package Oracle."""
    return _oracle_guide_count(audits, "unidentified")


def _oracle_guide_count(audits: list[dict[str, Any]], key: str) -> int:
    for audit in audits:
        summary = audit.get("_secondConsultationCounts")
        if summary is not None:
            return int(summary.get(key) or 0)
    return 0


def selected_audits(audits: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Projeta apenas as guias selecionadas sem alterar os dados do cache."""
    visible = []
    for audit in audits:
        if "selectedGuides" not in audit:
            item = {**audit}
            item.pop("_secondConsultationCounts", None)
            visible.append(item)
            continue
        guides = audit["selectedGuides"]
        if not guides:
            continue
        if "currentGuides" not in audit:
            item = {**audit}
            item.pop("_secondConsultationCounts", None)
            visible.append(item)
            continue
        accounts = {number for guide in guides for number in guide["accountNumbers"]}
        authorizations = []
        seen_authorizations = set()
        for authorization in audit.get("guideAuthorizations", []):
            if authorization.get("accountNumber") not in accounts:
                continue
            key = (
                authorization["guideNumber"],
                authorization["authorization"],
                authorization["requestNumber"],
            )
            if key not in seen_authorizations:
                seen_authorizations.add(key)
                authorizations.append(authorization)
        guide_numbers = list(
            dict.fromkeys(
                guide["guideNumber"] for guide in guides if guide["guideNumber"]
            )
        )
        item = {
            **audit,
            "operatorGuide": ", ".join(guide_numbers) or "—",
            "currentGuides": guides,
            "previousAttendances": [
                attendance
                for attendance in audit.get("previousAttendances", [])
                if attendance.get("currentAccountNumber") in accounts
            ],
            "guideAuthorizations": authorizations,
            "accountCooperators": [
                account
                for account in audit.get("accountCooperators", [])
                if account.get("accountNumber") in accounts
            ],
            "accountAttendanceDates": {
                number: value
                for number, value in audit.get("accountAttendanceDates", {}).items()
                if number in accounts
            },
        }
        item.pop("_secondConsultationCounts", None)
        item.pop("unselectedGuides", None)
        visible.append(item)
    return visible


def sort_second_consultation_audits(
    audits: list[dict[str, Any]], sort_criteria: list[dict[str, str]] | None
) -> list[dict[str, Any]]:
    """Ordena a lista já filtrada, mantendo valores ausentes ao final."""
    sorted_audits = list(audits)
    for criterion in reversed(sort_criteria or []):
        column_id = criterion["column_id"]
        field = _SORT_FIELDS.get(column_id)
        if field is None:
            continue

        present = [
            audit
            for audit in sorted_audits
            if _sort_value(column_id, audit.get(field)) is not None
        ]
        absent = [
            audit
            for audit in sorted_audits
            if _sort_value(column_id, audit.get(field)) is None
        ]
        present.sort(
            key=lambda audit: _sort_value(column_id, audit.get(field)),
            reverse=criterion["direction"] == "desc",
        )
        sorted_audits = [*present, *absent]
    return sorted_audits


def _sort_value(column_id: str, value: Any):
    if value is None or value == "" or value == "—":
        return None
    if column_id in _DATE_COLUMNS:
        try:
            return datetime.strptime(str(value), "%d/%m/%Y")
        except ValueError:
            return datetime.min
    if column_id in _NUMBER_COLUMNS:
        normalized = (
            str(value).replace("R$", "").strip().replace(".", "").replace(",", ".")
        )
        try:
            return float(normalized)
        except ValueError:
            return 0
    normalized = unicodedata.normalize("NFKD", str(value).casefold())
    return "".join(
        character for character in normalized if not unicodedata.combining(character)
    )
