"""Regras da pesquisa de análises de segunda consulta."""

import json
import unicodedata
from datetime import date, datetime
from time import perf_counter
from typing import Any

import oracledb

from app.services.audit.listing.audit_search_executor import execute_audit_search
from app.services.audit.listing.second_consultation_attendance_history import enrich_attendance_intervals
from app.services.audit.listing.second_consultation_cooperators import enrich_account_cooperators
from app.services.audit.listing.second_consultation_rules import minimum_interval_by_analysis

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


def _attendance_candidates(connection: Any, filters: dict[str, Any], establishment: int):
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
            [establishment, filters.get("nr_seq_analise"), provider_code, start, end, output],
        )
        result_cursor = output.getvalue()
        rows = result_cursor.fetchall()
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()
    missing_dates = {int(sequence) for sequence, value in rows if value is None}
    dates = [value.date() if isinstance(value, datetime) else value for _, value in rows if value is not None]
    return {int(sequence) for sequence, _ in rows}, (min(dates), max(dates)) if dates else None, missing_dates


def classify_attendance_intervals(
    connection: Any,
    audits: list[dict[str, Any]],
    operator: str | None = None,
    days: int | None = None,
    minimum: int | None = None,
    maximum: int | None = None,
    include_unselected: bool = False,
) -> list[dict[str, Any]]:
    """Classifica guias no Oracle, que deriva os intervalos diretamente das contas."""
    payload = {
        "auditorias": [
            {
                "analise": audit.get("nrSeqAnalise"),
                "guias": [
                    {
                        "sequencia": guide.get("guideSequence"),
                        "chaveAlternativa": guide.get("fallbackKey"),
                        "numero": guide.get("guideNumber"),
                        "contas": guide.get("accountNumbers", []),
                    }
                    for guide in audit.get("currentGuides", [])
                ],
            }
            for audit in audits
            if audit.get("nrSeqAnalise") is not None
        ]
    }
    cursor = connection.cursor()
    result_cursor = None
    classifications: dict[int, dict[int, tuple[bool, int | None]]] = {}
    summary = {"selected": 0, "unselected": 0, "unidentified": 0}
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUD_SEG_CONS_BUSCA_PCK.CLASSIFICAR_GUIAS",
            [json.dumps(payload, ensure_ascii=False), operator, days, minimum, maximum, output],
        )
        result_cursor = output.getvalue()
        for row in result_cursor.fetchall():
            (
                row_type,
                audit_number,
                guide_ordinal,
                _guide_sequence,
                _fallback_key,
                _guide_number,
                selected,
                interval_days,
                selected_count,
                unselected_count,
                unidentified_count,
            ) = row
            if row_type == "R":
                summary = {
                    "selected": int(selected_count or 0),
                    "unselected": int(unselected_count or 0),
                    "unidentified": int(unidentified_count or 0),
                }
                continue
            classifications.setdefault(int(audit_number), {})[int(guide_ordinal) - 1] = (
                selected == "S",
                int(interval_days) if interval_days is not None else None,
            )
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()

    interval_summaries = minimum_interval_by_analysis(
        (audit_number, interval_days)
        for audit_number, guide_results in classifications.items()
        for is_selected, interval_days in guide_results.values()
        if is_selected
    )
    classified = []
    for audit in audits:
        audit_number = audit.get("nrSeqAnalise")
        guide_results = classifications.get(int(audit_number), {}) if audit_number is not None else {}
        selected_guides = []
        unselected_guides = []
        for index, guide in enumerate(audit.get("currentGuides", [])):
            is_selected, interval_days = guide_results.get(index, (False, None))
            if is_selected:
                selected_guides.append(guide)
            else:
                unselected_guides.append(guide)
        if not audit.get("currentGuides"):
            # Legacy result shapes without a guide collection remain visible;
            # production Segunda Consulta searches always include currentGuides.
            classified.append({**audit, "_secondConsultationCounts": summary})
            continue
        if selected_guides or include_unselected:
            classified.append(
                {
                    **audit,
                    "selectedGuides": selected_guides,
                    "unselectedGuides": unselected_guides,
                    "attendanceIntervalDays": (
                        interval_summaries.get(int(audit_number))
                        if audit_number is not None
                        else None
                    ),
                    "_secondConsultationCounts": summary,
                }
            )
    return classified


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
            key = (authorization["guideNumber"], authorization["authorization"], authorization["requestNumber"])
            if key not in seen_authorizations:
                seen_authorizations.add(key)
                authorizations.append(authorization)
        guide_numbers = list(dict.fromkeys(guide["guideNumber"] for guide in guides if guide["guideNumber"]))
        item = {
            **audit,
            "operatorGuide": ", ".join(guide_numbers) or "—",
            "currentGuides": guides,
            "previousAttendances": [
                attendance for attendance in audit.get("previousAttendances", [])
                if attendance.get("currentAccountNumber") in accounts
            ],
            "guideAuthorizations": authorizations,
            "accountCooperators": [
                account for account in audit.get("accountCooperators", [])
                if account.get("accountNumber") in accounts
            ],
            "accountAttendanceDates": {
                number: value for number, value in audit.get("accountAttendanceDates", {}).items()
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


def execute_second_consultation_search(
    connection: Any,
    filters: dict[str, Any],
    username: str,
    establishment: int,
    profile_code: int | None,
    previous_transaction_id: int | None,
    diagnostics: dict[str, Any] | None = None,
) -> tuple[int, list[dict[str, Any]], list[dict[str, Any]], int, float]:
    """Busca análises e mede as etapas sem alterar o payload da API."""
    pipeline_started = perf_counter()
    metrics = diagnostics if diagnostics is not None else {}
    if diagnostics is not None:
        diagnostics.clear()

    candidate_started = perf_counter()
    candidate_ids, analysis_window, missing_dates = _attendance_candidates(
        connection, filters, establishment
    )
    # O Tasy exige uma data de referência. A janela cobre as datas de análise
    # dos candidatos, mas a seleção definitiva usa o atendimento de cada conta.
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
        "date_from": analysis_window[0].isoformat() if analysis_window else filters["date_from"],
        "date_to": analysis_window[1].isoformat() if analysis_window else filters["date_to"],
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
    metrics["candidate_filter_ms"] = round(
        (perf_counter() - filter_started) * 1000, 2
    )
    metrics["matched_analyses"] = len(candidates)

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
    metrics["pipeline_ms"] = round((perf_counter() - pipeline_started) * 1000, 2)

    return transaction_id, page, audits, len(sorted_audits), metrics["pipeline_ms"]


def _sort_value(column_id: str, value: Any):
    if value is None or value == "" or value == "—":
        return None
    if column_id in _DATE_COLUMNS:
        try:
            return datetime.strptime(str(value), "%d/%m/%Y")
        except ValueError:
            return datetime.min
    if column_id in _NUMBER_COLUMNS:
        normalized = str(value).replace("R$", "").strip().replace(".", "").replace(",", ".")
        try:
            return float(normalized)
        except ValueError:
            return 0
    normalized = unicodedata.normalize("NFKD", str(value).casefold())
    return "".join(character for character in normalized if not unicodedata.combining(character))
