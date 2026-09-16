"""Carga da listagem pela rotina nativa do Tasy."""

from datetime import date, datetime
from decimal import Decimal
from typing import Any

import oracledb


def format_tasy_date(value: str | None) -> str:
    if not value:
        return ""
    parsed = date.fromisoformat(value)
    return f"{parsed.day}/{parsed.month}/{parsed.year}"


def build_search_parameters(filters: dict[str, Any]) -> str:
    """Monta o DS_PARAM_BUSCA_P no formato usado pela tela nativa do Tasy."""
    date_type = {
        "receivedDate": "4",
        "startDate": "1",
        "endDate": "2",
    }.get(str(filters.get("date_filter") or "0"), str(filters.get("date_filter") or "0"))
    values: list[tuple[str, Any]] = []
    analysis_situation = str(filters.get("analysis_situation", 0))
    if analysis_situation not in {"0", "1", "2"}:
        analysis_situation = "0"

    if filters.get("nr_seq_analise") not in (None, ""):
        values.extend([
            ("nr_seq_analise", filters["nr_seq_analise"]),
            ("ie_tipo_data_rg.ItemIndex", date_type),
        ])

    values.extend([
        ("situacao_analise_rg.ItemIndex", analysis_situation),
        ("analise_lib_automatic_cb.checked", "0"),
        ("analise_sem_grup_vin_cb.checked", "0"),
        ("ie_buscar_guias_atend_cb.checked", "0"),
        ("nr_seq_ocorrencia", ""),
    ])
    if analysis_situation in {"1", "2"} and filters.get("audit_username"):
        values.append(("nm_usuario_audit", filters["audit_username"]))
    optional_values = {
        "ie_tipo_guia": filters.get("guide_type"),
        "nr_seq_lote_analise": filters.get("batch_number"),
        "nr_seq_protocolo": filters.get("batch_protocol"),
        "nr_seq_grupo_auditor_atual": filters.get("responsible_group"),
        "nr_seq_segurado": filters.get("beneficiary_code"),
        "nr_seq_prestador": filters.get("provider_code"),
        "cd_guia": filters.get("operator_guide"),
    }
    values.extend((key, value) for key, value in optional_values.items() if value not in (None, ""))
    raw_status_codes = [str(code) for code in filters.get("status_codes", [])]
    status_codes = [code for code in raw_status_codes if code in {"A", "C", "D", "G", "J", "L", "P", "S", "T", "X"}]
    if status_codes:
        quoted_codes = ",".join(f"'{code}'" for code in status_codes)
        values.append(("ds_status", f"and IE_STATUS in ({quoted_codes})"))
    generated_status_codes = [
        code for code in raw_status_codes
        if code in {"AUDITORIA_TECNICA_FINALIZADA", "ETAPA_ANTERIOR_AUDITORIA_TECNICA"}
    ]
    if generated_status_codes:
        values.append(("ie_tipo_situacao", ",".join(generated_status_codes)))
    origin_scope = filters.get("analysis_origin_scope")
    if origin_scope == "interchange":
        values.append(("ie_origem_analise", "3"))
    elif origin_scope == "local":
        values.append(("ie_origem_analise_in", "1,2,4,5,6,7,8"))
    values.append(("ie_tipo_data_rg.ItemIndex", date_type))

    if date_type != "0":
        values.extend([
            ("dt_de", format_tasy_date(filters.get("date_from"))),
            ("dt_ate", format_tasy_date(filters.get("date_to"))),
        ])

    values.extend([
        ("ie_pcmso_cb.checked", "0"),
        ("ie_beneficiario_pcmso_cb.checked", "0"),
    ])
    return ";".join(f"{key}={value}" for key, value in values) + ";"


def _format_date(value: datetime | None) -> str:
    return value.strftime("%d/%m/%Y") if value else "—"


def _format_currency(value: Any) -> str:
    amount = Decimal(str(value or 0))
    return f"R$ {amount:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


VALUE_FIELD_INDEXES = {
    "presentedValue": 11,
    "calculatedValue": 12,
    "discountedValue": 13,
    "releasedValue": 14,
}


def _filter_value_rows(
    rows: list[tuple[Any, ...]],
    value_filter: str | None,
    amount_from: Decimal | None,
    amount_to: Decimal | None,
) -> list[tuple[Any, ...]]:
    """Aplica no backend a faixa do tipo de valor escolhido na tela."""
    value_index = VALUE_FIELD_INDEXES.get(value_filter or "")
    if value_index is None or (amount_from is None and amount_to is None):
        return rows

    def is_in_range(row: tuple[Any, ...]) -> bool:
        value = Decimal(str(row[value_index] or 0))
        return (
            (amount_from is None or value >= amount_from)
            and (amount_to is None or value <= amount_to)
        )

    return [row for row in rows if is_in_range(row)]


def _sort_rows_by_analysis_desc(rows: list[tuple[Any, ...]]) -> list[tuple[Any, ...]]:
    """Mantém a lista de auditorias ordenada pela análise mais recente."""
    return sorted(rows, key=lambda row: int(row[0] or 0), reverse=True)


def _map_interface_rows(
    rows: list[tuple[Any, ...]],
    transaction_id: int,
) -> list[dict[str, Any]]:
    """Converte o cursor da INTERFACE_OBTER_TB_BUSCA_LISTAGEM para a tela."""
    return [
        {
            "nrSeqAnalise": row[0],
            "nrIdTransacao": transaction_id,
            "status": row[15] or "—",
            "responsible": str(row[1] or "").strip() or "—",
            "batch": str(row[2] or "—"),
            "protocol": str(row[17] or "—"),
            "operatorGuide": str(row[18] or "—"),
            "type": str(row[3] or "—"),
            "accountType": str(row[22] or "—"),
            "analysisOrigin": str(row[7] or "—"),
            "group": str(row[4] or "—"),
            "provider": str(row[5] or "").strip() or "—",
            "beneficiary": str(row[19] or "—"),
            "codBeneficiario": str(row[20] or "—"),
            "receivedDate": _format_date(row[8]),
            "startDate": _format_date(row[21] or row[9]),
            "endDate": _format_date(row[10]),
            "presentedValue": _format_currency(row[11]),
            "calculatedValue": _format_currency(row[12]),
            "discountedValue": _format_currency(row[13]),
            "releasedValue": _format_currency(row[14]),
            "priority": "—",
            "category": "—",
        }
        for row in rows
    ]


def execute_audit_search(
    connection: Any,
    filters: dict[str, Any],
    username: str,
    establishment: int,
    previous_transaction_id: int | None = None,
) -> tuple[int, list[dict[str, Any]], str]:
    """Executa a wrapper Tasy e lê o cursor devolvido por ela."""
    cursor = connection.cursor()
    try:
        transaction_id = cursor.var(oracledb.NUMBER)
        transaction_id.setvalue(0, previous_transaction_id)
        result_cursor = cursor.var(oracledb.CURSOR)
        search_parameters = build_search_parameters({**filters, "audit_username": username})
        cursor.callproc(
            "INTERFACE_OBTER_TB_BUSCA_LISTAGEM",
            [search_parameters, username, establishment, transaction_id, result_cursor],
        )
        generated_transaction_id = int(transaction_id.getvalue())
        oracle_result_cursor = result_cursor.getvalue()
        try:
            rows = _filter_value_rows(
                oracle_result_cursor.fetchall(),
                filters.get("value_filter"),
                filters.get("amount_from"),
                filters.get("amount_to"),
            )
            rows = _sort_rows_by_analysis_desc(rows)
            return (
                generated_transaction_id,
                _map_interface_rows(rows, generated_transaction_id),
                search_parameters,
            )
        finally:
            oracle_result_cursor.close()
    finally:
        cursor.close()
