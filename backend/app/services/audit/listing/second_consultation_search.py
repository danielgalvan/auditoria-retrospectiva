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
    """Inclui todos os atendimentos anteriores do mesmo prestador e beneficiário."""
    if not any(audit.get("nrSeqAnalise") is not None for audit in audits):
        return [
            {**audit, "attendanceIntervalDays": None, "previousAttendances": [], "guideAuthorizations": []}
            for audit in audits
        ]

    sql = """
        SELECT atual.nr_sequencia,
               conta_atual.nr_sequencia,
               conta_atual.cd_guia,
               conta_atual.dt_atendimento,
               anterior.nr_sequencia,
               anterior.cd_guia,
               anterior.dt_atendimento,
               anterior.nr_seq_analise
          FROM (SELECT DISTINCT nr_sequencia
                  FROM pls_analise_conta_temp
                 WHERE nr_id_transacao = :transaction_id) atual
          JOIN pls_conta conta_atual
            ON conta_atual.nr_seq_analise = atual.nr_sequencia
          LEFT JOIN pls_conta anterior
            ON anterior.nr_seq_prestador = conta_atual.nr_seq_prestador
           AND anterior.nr_seq_segurado = conta_atual.nr_seq_segurado
           AND anterior.dt_atendimento < conta_atual.dt_atendimento
           AND (anterior.nr_seq_analise IS NULL
                OR anterior.nr_seq_analise <> atual.nr_sequencia)
         ORDER BY atual.nr_sequencia,
                  conta_atual.dt_atendimento DESC NULLS LAST,
                  conta_atual.nr_sequencia,
                  anterior.dt_atendimento DESC,
                  anterior.nr_sequencia DESC
    """

    cursor = connection.cursor()
    try:
        cursor.execute(sql, {"transaction_id": transaction_id})
        history_by_analysis: dict[int, list[dict[str, Any]]] = {}
        for (sequence, current_account, current_guide, current_date,
             previous_account, guide_number, previous_date, previous_analysis) in cursor.fetchall():
            if previous_date is None:
                continue
            previous_attendance = {
                "guideNumber": guide_number,
                "attendanceDate": _format_display_date(previous_date),
                "attendanceDateTime": _format_display_datetime(previous_date),
                "intervalDays": _calendar_day_difference(current_date, previous_date),
                "analysisNumber": previous_analysis,
                "accountNumber": str(previous_account),
                "currentAccountNumber": str(current_account),
                "currentGuideNumber": str(current_guide) if current_guide is not None else "",
                "currentAttendanceDate": _format_display_date(current_date),
                "currentAttendanceDateTime": _format_display_datetime(current_date),
            }
            history_by_analysis.setdefault(int(sequence), []).append(previous_attendance)

        cursor.execute(
            """
            SELECT DISTINCT conta.nr_seq_analise, conta.cd_guia, requisicao.cd_senha,
                            execucao.nr_seq_requisicao
              FROM pls_conta conta
              LEFT JOIN pls_guia_plano guia
                ON guia.nr_sequencia = conta.nr_seq_guia
              LEFT JOIN pls_execucao_requisicao execucao
                ON execucao.nr_seq_guia = guia.nr_sequencia
              LEFT JOIN pls_requisicao requisicao
                ON requisicao.nr_sequencia = execucao.nr_seq_requisicao
             WHERE EXISTS (
                   SELECT 1 FROM pls_analise_conta_temp atual
                    WHERE atual.nr_id_transacao = :transaction_id
                      AND atual.nr_sequencia = conta.nr_seq_analise
             )
             ORDER BY conta.nr_seq_analise, conta.cd_guia, requisicao.cd_senha,
                      execucao.nr_seq_requisicao
            """,
            {"transaction_id": transaction_id},
        )
        guides_by_analysis: dict[int, list[dict[str, str]]] = {}
        for sequence, guide_number, authorization, request_number in cursor.fetchall():
            guides_by_analysis.setdefault(int(sequence), []).append(
                {
                    "guideNumber": str(guide_number).strip() if guide_number is not None else "",
                    "authorization": str(authorization).strip() if authorization is not None else "",
                    "requestNumber": str(request_number) if request_number is not None else "",
                }
            )
    finally:
        cursor.close()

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
                    min(attendance["intervalDays"] for attendance in previous_attendances)
                    if previous_attendances
                    else None
                ),
                "previousAttendances": previous_attendances,
                "guideAuthorizations": (
                    guides_by_analysis.get(int(sequence), []) if sequence is not None else []
                ),
            }
        )
    return enriched


def filter_attendance_intervals(
    audits: list[dict[str, Any]],
    operator: str | None = None,
    days: int | None = None,
    minimum: int | None = None,
    maximum: int | None = None,
) -> list[dict[str, Any]]:
    """Filtra pela ocorrência que satisfaça o comparador ou os limites legados."""
    if operator is None and days is None and minimum is None and maximum is None:
        return audits

    filtered = []
    for audit in audits:
        history = audit.get("previousAttendances") or []
        intervals = [
            attendance["intervalDays"]
            for attendance in history
            if attendance.get("intervalDays") is not None
        ]
        if not intervals and audit.get("attendanceIntervalDays") is not None:
            intervals = [audit["attendanceIntervalDays"]]

        if operator is not None and days is not None:
            matching_intervals = [
                interval for interval in intervals if _matches_comparator(interval, operator, days)
            ]
        else:
            matching_intervals = [
                interval
                for interval in intervals
                if (minimum is None or interval >= minimum)
                and (maximum is None or interval <= maximum)
            ]

        if matching_intervals:
            # Mostra o menor intervalo que atende ao filtro, entre todas as contas.
            filtered.append({**audit, "attendanceIntervalDays": min(matching_intervals)})
    return filtered


def _matches_comparator(value: int, operator: str, days: int) -> bool:
    return {
        "<": value < days,
        "<=": value <= days,
        "=": value == days,
        ">=": value >= days,
        ">": value > days,
    }.get(operator, False)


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
        "attendance_interval_operator": None,
        "attendance_interval_days": None,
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
        filters.get("attendance_interval_operator"),
        filters.get("attendance_interval_days"),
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


def _format_display_date(value: date | datetime) -> str:
    display_date = value.date() if isinstance(value, datetime) else value
    return display_date.strftime("%d/%m/%Y")


def _format_display_datetime(value: date | datetime) -> str:
    return value.strftime("%d/%m/%Y %H:%M:%S") if isinstance(value, datetime) else _format_display_date(value)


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
