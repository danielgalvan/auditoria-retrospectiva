"""Regras da pesquisa de análises de segunda consulta."""

import unicodedata
from datetime import date, datetime
from time import perf_counter
from typing import Any

from app.services.audit.listing.audit_search_executor import execute_audit_search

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


def enrich_attendance_intervals(
    connection: Any, transaction_id: int, audits: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    """Calcula os dias desde o atendimento anterior do mesmo prestador e beneficiário."""
    if not any(audit.get("nrSeqAnalise") is not None for audit in audits):
        return [{**audit, "attendanceIntervalDays": None} for audit in audits]

    sql = """
        SELECT atual.nr_sequencia,
               atual.dt_atendimento,
               MAX(anterior.dt_atendimento_referencia) AS atendimento_anterior
          FROM pls_analise_conta_temp atual
          LEFT JOIN pls_conta anterior
            ON anterior.nr_seq_prestador_exec = atual.nr_seq_prestador
           AND anterior.nr_seq_segurado = atual.nr_seq_segurado
           AND anterior.dt_atendimento_referencia < atual.dt_atendimento
           AND (anterior.nr_seq_analise IS NULL
                OR anterior.nr_seq_analise <> atual.nr_sequencia)
         WHERE atual.nr_id_transacao = :transaction_id
         GROUP BY atual.nr_sequencia, atual.dt_atendimento
    """

    cursor = connection.cursor()
    try:
        cursor.execute(sql, {"transaction_id": transaction_id})
        intervals = {
            int(sequence): _calendar_day_difference(current_date, previous_date)
            for sequence, current_date, previous_date in cursor.fetchall()
        }
    finally:
        cursor.close()

    return [
        {
            **audit,
            "attendanceIntervalDays": intervals.get(int(audit["nrSeqAnalise"]))
            if audit.get("nrSeqAnalise") is not None
            else None,
        }
        for audit in audits
    ]


def filter_attendance_intervals(
    audits: list[dict[str, Any]], minimum: int | None, maximum: int | None
) -> list[dict[str, Any]]:
    """Aplica limites inclusivos; análises sem atendimento anterior não correspondem."""
    if minimum is None and maximum is None:
        return audits

    return [
        audit
        for audit in audits
        if audit.get("attendanceIntervalDays") is not None
        and (minimum is None or audit["attendanceIntervalDays"] >= minimum)
        and (maximum is None or audit["attendanceIntervalDays"] <= maximum)
    ]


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
) -> tuple[int, list[dict[str, Any]], list[dict[str, Any]], int, float]:
    """Busca candidatas no Tasy e aplica intervalo, ordenação e paginação na aplicação."""
    tasy_filters = {
        **filters,
        "attendance_interval_days_from": None,
        "attendance_interval_days_to": None,
        "page_number": 1,
        "page_size": None,
        "page_only": False,
        "sort_criteria": [],
    }
    database_started = perf_counter()
    transaction_id, candidates, _, _ = execute_audit_search(
        connection,
        tasy_filters,
        username,
        establishment,
        profile_code,
        previous_transaction_id,
    )
    database_ms = (perf_counter() - database_started) * 1000
    database_started = perf_counter()
    audits = enrich_attendance_intervals(connection, transaction_id, candidates)
    database_ms += (perf_counter() - database_started) * 1000
    audits = filter_attendance_intervals(
        audits,
        filters.get("attendance_interval_days_from"),
        filters.get("attendance_interval_days_to"),
    )
    sorted_audits = sort_second_consultation_audits(
        audits, filters.get("sort_criteria")
    )
    page_number = filters.get("page_number", 1)
    page_size = filters.get("page_size")
    page = (
        sorted_audits
        if page_size is None
        else sorted_audits[(page_number - 1) * page_size : page_number * page_size]
    )
    return transaction_id, page, audits, len(audits), round(database_ms, 2)


def _calendar_day_difference(
    current: date | datetime | None, previous: date | datetime | None
) -> int | None:
    if current is None or previous is None:
        return None
    current_date = current.date() if isinstance(current, datetime) else current
    previous_date = previous.date() if isinstance(previous, datetime) else previous
    return (current_date - previous_date).days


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
