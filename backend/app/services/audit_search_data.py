"""Carga da listagem pela rotina nativa do Tasy."""

from datetime import date, datetime
from decimal import Decimal
from typing import Any

import oracledb


AUDIT_SEARCH_SQL = """
    SELECT
        a.nr_sequencia AS nr_seq_analise,
        a.nr_id_transacao,
        a.ds_status,
        CASE
            WHEN a.nr_seq_grupo_auditor IS NOT NULL
            THEN obter_desc_usuario(grupo_conta.nm_auditor_atual)
        END AS responsavel,
        a.nr_seq_lote_protocolo AS lote,
        a.nr_seq_protocolo AS protocolo,
        a.cd_guia AS guia_operadora,
        a.ds_tipo_guia AS tipo,
        a.ds_origem_analise AS origem_analise,
        grupo_conta.nr_seq_grupo AS nr_seq_grupo_auditor,
        grupo_auditor.nm_grupo_auditor AS grupo_responsavel,
        a.nm_prestador_f AS prestador,
        a.nm_segurado AS beneficiario,
        a.nr_seq_segurado AS cod_beneficiario,
        CASE
            WHEN a.ie_origem_analise IN (4, 8) THEN (
                SELECT MAX(prec.dt_apresentacao_lote)
                FROM pls_rec_glosa_conta crec
                JOIN pls_rec_glosa_protocolo prec
                    ON prec.nr_sequencia = crec.nr_seq_protocolo
                WHERE crec.nr_seq_analise = a.nr_sequencia
            )
            ELSE proto.dt_recebimento
        END AS dt_recebimento,
        a.dt_analise AS dt_inicio,
        analise.dt_liberacao_analise AS dt_fim,
        a.ds_vl_apresentado AS vl_apresentado,
        a.vl_acatado AS vl_calculado,
        a.vl_recursado AS vl_glosa,
        a.vl_liberado
    FROM pls_analise_conta_temp a
    LEFT JOIN pls_auditoria_conta_grupo grupo_conta
        ON grupo_conta.nr_seq_analise = a.nr_sequencia
       AND grupo_conta.nr_seq_grupo = a.nr_seq_grupo_auditor
       AND grupo_conta.nr_sequencia = (
           SELECT MAX(grupo_atual.nr_sequencia)
           FROM pls_auditoria_conta_grupo grupo_atual
           WHERE grupo_atual.nr_seq_analise = a.nr_sequencia
             AND grupo_atual.nr_seq_grupo = a.nr_seq_grupo_auditor
       )
    LEFT JOIN pls_grupo_auditor grupo_auditor
        ON grupo_auditor.nr_sequencia = grupo_conta.nr_seq_grupo
    LEFT JOIN pls_protocolo_conta proto
        ON proto.nr_sequencia = a.nr_seq_protocolo
    LEFT JOIN pls_analise_conta analise
        ON analise.nr_sequencia = a.nr_sequencia
    WHERE a.nr_id_transacao = :nr_id_transacao
      AND (
          :amount_from IS NULL
          OR CASE :value_filter
              WHEN 'presentedValue' THEN a.ds_vl_apresentado
              WHEN 'calculatedValue' THEN a.vl_acatado
              WHEN 'discountedValue' THEN a.vl_recursado
              WHEN 'releasedValue' THEN a.vl_liberado
          END >= :amount_from
      )
      AND (
          :amount_to IS NULL
          OR CASE :value_filter
              WHEN 'presentedValue' THEN a.ds_vl_apresentado
              WHEN 'calculatedValue' THEN a.vl_acatado
              WHEN 'discountedValue' THEN a.vl_recursado
              WHEN 'releasedValue' THEN a.vl_liberado
          END <= :amount_to
      )
    ORDER BY a.dt_analise DESC
"""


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
    status_codes = [str(code) for code in filters.get("status_codes", []) if str(code) in {"A", "C", "D", "G", "J", "L", "P", "S", "T", "X"}]
    if status_codes:
        quoted_codes = ",".join(f"'{code}'" for code in status_codes)
        values.append(("ds_status", f"and IE_STATUS in ({quoted_codes})"))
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


def _map_rows(cursor: Any) -> list[dict[str, Any]]:
    columns = [column[0].lower() for column in cursor.description]
    return [
        {
            "nrSeqAnalise": item["nr_seq_analise"],
            "status": item["ds_status"] or "—",
            "responsible": str(item["responsavel"] or "").strip() or "—",
            "batch": str(item["lote"] or "—"),
            "protocol": str(item["protocolo"] or "—"),
            "operatorGuide": str(item["guia_operadora"] or "—"),
            "type": str(item["tipo"] or "—"),
            "analysisOrigin": str(item["origem_analise"] or "—"),
            "group": str(item["grupo_responsavel"] or item["nr_seq_grupo_auditor"] or "—"),
            "provider": str(item["prestador"] or "").strip() or "—",
            "beneficiary": str(item["beneficiario"] or "").strip() or "—",
            "codBeneficiario": str(item["cod_beneficiario"] or "—"),
            "receivedDate": _format_date(item["dt_recebimento"]),
            "startDate": _format_date(item["dt_inicio"]),
            "endDate": _format_date(item["dt_fim"]),
            "presentedValue": _format_currency(item["vl_apresentado"]),
            "calculatedValue": _format_currency(item["vl_calculado"]),
            "discountedValue": _format_currency(item["vl_glosa"]),
            "releasedValue": _format_currency(item["vl_liberado"]),
            "priority": "—",
            "category": "—",
        }
        for row in cursor.fetchall()
        for item in [dict(zip(columns, row))]
    ]


def execute_audit_search(
    connection: Any,
    filters: dict[str, Any],
    username: str,
    establishment: int,
    previous_transaction_id: int | None = None,
) -> tuple[int, list[dict[str, Any]], str]:
    """Executa a carga Tasy e lê exclusivamente o lote retornado pela rotina."""
    cursor = connection.cursor()
    try:
        transaction_id = cursor.var(oracledb.NUMBER)
        transaction_id.setvalue(0, previous_transaction_id)
        search_parameters = build_search_parameters({**filters, "audit_username": username})
        cursor.callproc(
            "ALIMENTA_TB_BUSCA_ANALISE_JS",
            [search_parameters, username, establishment, transaction_id],
        )
        generated_transaction_id = int(transaction_id.getvalue())
        value_filter = filters.get("value_filter")
        if value_filter not in {"presentedValue", "calculatedValue", "discountedValue", "releasedValue"}:
            value_filter = None
        cursor.execute(
            AUDIT_SEARCH_SQL,
            {
                "nr_id_transacao": generated_transaction_id,
                "value_filter": value_filter,
                "amount_from": filters.get("amount_from") if value_filter else None,
                "amount_to": filters.get("amount_to") if value_filter else None,
            },
        )
        return generated_transaction_id, _map_rows(cursor), search_parameters
    finally:
        cursor.close()
