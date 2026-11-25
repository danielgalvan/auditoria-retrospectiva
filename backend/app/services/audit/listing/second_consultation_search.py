"""Regras da pesquisa de análises de segunda consulta."""

import json
import unicodedata
from datetime import date, datetime
from time import perf_counter
from typing import Any

from app.services.audit.listing.audit_search_executor import execute_audit_search
from app.services.audit.listing.second_consultation_cooperators import enrich_account_cooperators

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
    try:
        cursor.execute(
            """
            SELECT DISTINCT analise.nr_sequencia, analise.dt_analise
              FROM pls_analise_conta analise
              JOIN pls_grupo_auditor grupo
                ON grupo.cd_estabelecimento = analise.cd_estabelecimento
               AND grupo.ie_situacao = 'A'
               AND (grupo.nr_sequencia = analise.nr_seq_grupo_auditor OR EXISTS (
                    SELECT 1 FROM pls_auditoria_conta_grupo grupo_analise
                     WHERE grupo_analise.nr_seq_analise = analise.nr_sequencia
                       AND grupo_analise.nr_seq_grupo = grupo.nr_sequencia
               ))
              JOIN pls_classif_grupo_auditor classificacao_core
                ON classificacao_core.nr_sequencia = grupo.nr_seq_classificacao
               AND classificacao_core.cd_estabelecimento = grupo.cd_estabelecimento
               AND classificacao_core.ie_situacao = 'A'
              JOIN interface_classificacao_grupo_auditor classificacao
                ON classificacao.nr_seq_classificacao = grupo.nr_seq_classificacao
               AND classificacao.cd_estabelecimento = grupo.cd_estabelecimento
               AND classificacao.ie_situacao = 'A'
              JOIN interface_grupo_auditor_config configuracao
                ON configuracao.nr_seq_grupo_auditor = grupo.nr_sequencia
               AND configuracao.nr_seq_classificacao = grupo.nr_seq_classificacao
               AND configuracao.cd_estabelecimento = grupo.cd_estabelecimento
               AND configuracao.ie_situacao = 'A'
               AND configuracao.ie_papel = 'S'
             WHERE analise.cd_estabelecimento = :establishment
               AND (:audit_number IS NULL OR analise.nr_sequencia = :audit_number)
               AND (:provider_code IS NULL OR analise.nr_seq_prestador = (
                    SELECT CASE WHEN COUNT(DISTINCT prestador.nr_sequencia) = 1
                                THEN MIN(prestador.nr_sequencia) ELSE -1 END
                      FROM pls_prestador prestador
                     WHERE TRIM(TO_CHAR(prestador.cd_prestador)) = :provider_code
                       AND EXISTS (
                            SELECT 1 FROM pls_prestador_pf_pj_v relacao
                             WHERE relacao.nr_sequencia = prestador.nr_sequencia
                               AND relacao.cd_estabelecimento = :establishment
                               AND relacao.ie_tipo_relacao <> 'F'
                               AND relacao.ie_situacao = 'A'
                               AND (relacao.dt_exclusao IS NULL OR relacao.dt_exclusao > SYSDATE)
                       )
               ))
               AND EXISTS (
                    SELECT 1 FROM pls_conta conta
                     WHERE conta.nr_seq_analise = analise.nr_sequencia
                       AND conta.dt_atendimento >= :date_from
                       AND conta.dt_atendimento < :date_to + 1
               )
            """,
            {"establishment": establishment, "audit_number": filters.get("nr_seq_analise"),
             "provider_code": provider_code, "date_from": start, "date_to": end},
        )
        rows = cursor.fetchall()
    finally:
        cursor.close()
    missing_dates = {int(sequence) for sequence, value in rows if value is None}
    dates = [value.date() if isinstance(value, datetime) else value for _, value in rows if value is not None]
    return {int(sequence) for sequence, _ in rows}, (min(dates), max(dates)) if dates else None, missing_dates


def enrich_attendance_intervals(
    connection: Any, transaction_id: int, audits: list[dict[str, Any]],
    date_from: date | None = None, date_to: date | None = None,
) -> list[dict[str, Any]]:
    """Inclui todos os atendimentos anteriores do mesmo prestador e beneficiário."""
    if not any(audit.get("nrSeqAnalise") is not None for audit in audits):
        return [
            {**audit, "attendanceIntervalDays": None, "previousAttendances": [], "guideAuthorizations": [], "currentGuides": []}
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

    sql = """
        SELECT atual.nr_sequencia,
               conta_atual.nr_sequencia,
               conta_atual.cd_guia,
               conta_atual.dt_atendimento,
               anterior.nr_sequencia,
               anterior.cd_guia,
               anterior.dt_atendimento,
               anterior.nr_seq_analise,
               conta_atual.nr_seq_guia,
               conta_atual.nr_seq_prestador,
               conta_atual.nr_seq_segurado
          FROM (SELECT DISTINCT nr_sequencia
                  FROM pls_analise_conta_temp
                 WHERE nr_id_transacao = :transaction_id
                   AND nr_sequencia IN (
                       SELECT nr FROM JSON_TABLE(:audit_ids, '$[*]' COLUMNS (nr NUMBER PATH '$'))
                   )) atual
          JOIN pls_conta conta_atual
            ON conta_atual.nr_seq_analise = atual.nr_sequencia
           AND (:date_from IS NULL OR conta_atual.dt_atendimento >= :date_from)
           AND (:date_to IS NULL OR conta_atual.dt_atendimento < :date_to + 1)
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
        parameters = {
            "transaction_id": transaction_id,
            "date_from": date_from,
            "date_to": date_to,
            "audit_ids": json.dumps([int(audit["nrSeqAnalise"]) for audit in audits if audit.get("nrSeqAnalise") is not None]),
        }
        cursor.execute(sql, parameters)
        history_by_analysis: dict[int, list[dict[str, Any]]] = {}
        current_guides_by_analysis: dict[int, dict[tuple[str, Any], dict[str, Any]]] = {}
        attendance_dates_by_analysis: dict[int, dict[str, str]] = {}
        for (sequence, current_account, current_guide, current_date,
             previous_account, guide_number, previous_date, previous_analysis,
             current_guide_sequence, current_provider, current_beneficiary) in cursor.fetchall():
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
                            execucao.nr_seq_requisicao, conta.nr_sequencia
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
                      AND atual.nr_sequencia IN (
                          SELECT nr FROM JSON_TABLE(:audit_ids, '$[*]' COLUMNS (nr NUMBER PATH '$'))
                      )
             )
               AND (:date_from IS NULL OR conta.dt_atendimento >= :date_from)
               AND (:date_to IS NULL OR conta.dt_atendimento < :date_to + 1)
             ORDER BY conta.nr_seq_analise, conta.cd_guia, requisicao.cd_senha,
                      execucao.nr_seq_requisicao, conta.nr_sequencia
            """,
            parameters,
        )
        guides_by_analysis: dict[int, list[dict[str, str]]] = {}
        for sequence, guide_number, authorization, request_number, account_number in cursor.fetchall():
            guides_by_analysis.setdefault(int(sequence), []).append(
                {
                    "guideNumber": str(guide_number).strip() if guide_number is not None else "",
                    "authorization": str(authorization).strip() if authorization is not None else "",
                    "requestNumber": str(request_number) if request_number is not None else "",
                    "accountNumber": str(account_number),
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
                "currentGuides": list(current_guides_by_analysis.get(int(sequence), {}).values()) if sequence is not None else [],
                "accountAttendanceDates": attendance_dates_by_analysis.get(int(sequence), {}) if sequence is not None else {},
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
    include_unselected: bool = False,
) -> list[dict[str, Any]]:
    """Filtra pela ocorrência que satisfaça o comparador ou os limites legados."""
    filtered = []
    for audit in audits:
        history = audit.get("previousAttendances") or []
        if "currentGuides" in audit:
            selected_guides = []
            unselected_guides = []
            matching_all = []
            has_filter = operator is not None or days is not None or minimum is not None or maximum is not None
            for guide in audit["currentGuides"]:
                intervals = [
                    attendance["intervalDays"] for attendance in history
                    if attendance.get("currentAccountNumber") in guide["accountNumbers"]
                    and attendance.get("intervalDays") is not None
                ]
                matching = [
                    interval for interval in intervals
                    if (operator is not None and days is not None and _matches_comparator(interval, operator, days))
                    or (operator is None and (minimum is None or interval >= minimum)
                        and (maximum is None or interval <= maximum))
                ]
                if not has_filter or matching:
                    selected_guides.append(guide)
                    matching_all.extend(matching)
                else:
                    unselected_guides.append(guide)
            if selected_guides or include_unselected:
                filtered.append({
                    **audit,
                    "selectedGuides": selected_guides,
                    "unselectedGuides": unselected_guides,
                    "attendanceIntervalDays": min(matching_all) if matching_all else None,
                })
            continue
        if operator is None and days is None and minimum is None and maximum is None:
            filtered.append(audit)
            continue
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


def _guide_identities(audits: list[dict[str, Any]], field: str) -> set[tuple[str, str]]:
    identities = set()
    for audit in audits:
        for guide in audit.get(field, []):
            sequence = guide.get("guideSequence")
            if sequence is not None:
                identities.add(("guide", str(sequence)))
            elif guide.get("fallbackKey"):
                identities.add(("fallback", guide["fallbackKey"]))
    return identities


def count_selected_guides(audits: list[dict[str, Any]]) -> int:
    """Conta guias selecionadas distintas na pesquisa inteira."""
    return len(_guide_identities(audits, "selectedGuides"))


def count_unselected_guides(audits: list[dict[str, Any]]) -> int:
    """Uma guia selecionada em outra análise é contada apenas como selecionada."""
    return len(_guide_identities(audits, "unselectedGuides") - _guide_identities(audits, "selectedGuides"))


def count_unidentified_guide_accounts(audits: list[dict[str, Any]]) -> int:
    """Conta separadamente contas sem dados suficientes para identificar a guia."""
    return len({
        str(account)
        for audit in audits
        for field in ("selectedGuides", "unselectedGuides")
        for guide in audit.get(field, [])
        if guide.get("guideSequence") is None and not guide.get("fallbackKey")
        for account in guide["accountNumbers"]
    })


def selected_audits(audits: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Projeta apenas as guias selecionadas sem alterar os dados do cache."""
    visible = []
    for audit in audits:
        if "selectedGuides" not in audit:
            visible.append(audit)
            continue
        guides = audit["selectedGuides"]
        if not guides:
            continue
        if "currentGuides" not in audit:
            visible.append(audit)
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
) -> tuple[int, list[dict[str, Any]], list[dict[str, Any]], int, float]:
    """Busca candidatas no Tasy e aplica intervalo, ordenação e paginação na aplicação."""
    database_started = perf_counter()
    candidate_ids, analysis_window, missing_dates = _attendance_candidates(connection, filters, establishment)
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
    missing_from_result = missing_dates - {int(audit["nrSeqAnalise"]) for audit in candidates}
    if missing_from_result:
        cursor = connection.cursor()
        try:
            for audit_number in sorted(missing_from_result):
                cursor.callproc(
                    "INTERFACE_AUDITORIA_BUSCA_LISTAGEM_PCK.ANEXAR_SEGUNDA_CONSULTA",
                    [audit_number, username, establishment, transaction_id],
                )
        finally:
            cursor.close()
        transaction_id, candidates, _, _ = execute_audit_search(
            connection, {**tasy_filters, "page_only": True}, username,
            establishment, profile_code, transaction_id,
        )
    database_ms = (perf_counter() - database_started) * 1000
    database_started = perf_counter()
    candidates = [audit for audit in candidates if audit.get("nrSeqAnalise") in candidate_ids]
    audits = enrich_attendance_intervals(
        connection, transaction_id, candidates,
        date.fromisoformat(filters["date_from"]), date.fromisoformat(filters["date_to"]),
    )
    database_ms += (perf_counter() - database_started) * 1000
    audits = filter_attendance_intervals(
        audits,
        filters.get("attendance_interval_operator"),
        filters.get("attendance_interval_days"),
        filters.get("attendance_interval_days_from"),
        filters.get("attendance_interval_days_to"),
        include_unselected=True,
    )
    database_started = perf_counter()
    enrich_account_cooperators(connection, audits)
    database_ms += (perf_counter() - database_started) * 1000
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
    return transaction_id, page, audits, len(sorted_audits), round(database_ms, 2)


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
