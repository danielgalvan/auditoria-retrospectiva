"""Parâmetros da pesquisa no formato exigido pela rotina nativa do Tasy."""

from datetime import date
from typing import Any


def format_tasy_date(value: str | None) -> str:
    if not value:
        return ""
    parsed = date.fromisoformat(value)
    return f"{parsed.day}/{parsed.month}/{parsed.year}"


def _append_interface_pagination(
    values: list[tuple[str, Any]], filters: dict[str, Any]
) -> None:
    values.append(("interface_page_number", filters.get("page_number", 1)))
    if filters.get("page_size") not in (None, ""):
        values.append(("interface_page_size", filters["page_size"]))
    values.append(
        ("interface_page_only", "S" if filters.get("page_only") else "N")
    )
    sort_criteria = filters.get("sort_criteria") or []
    if sort_criteria:
        values.append(
            (
                "interface_sort_criteria",
                ",".join(
                    f"{criterion['column_id']}:{criterion['direction']}"
                    for criterion in sort_criteria
                ),
            )
        )


def build_search_parameters(
    filters: dict[str, Any], profile_code: int | None = None
) -> str:
    """Monta o DS_PARAM_BUSCA_P no formato usado pela tela nativa do Tasy."""
    audit_number = filters.get("nr_seq_analise")
    if audit_number not in (None, ""):
        values = [
            ("nr_seq_analise", audit_number),
            ("situacao_analise_rg.ItemIndex", "0"),
            ("analise_lib_automatic_cb.checked", "0"),
            ("analise_sem_grup_vin_cb.checked", "0"),
            ("ie_buscar_guias_atend_cb.checked", "0"),
            ("nr_seq_ocorrencia", ""),
            ("ie_tipo_data_rg.ItemIndex", "0"),
            ("ie_pcmso_cb.checked", "0"),
            ("ie_beneficiario_pcmso_cb.checked", "0"),
        ]
        if profile_code is not None:
            # Mantém o contexto de perfil, usado para aplicar as regras de acesso.
            values.append(("interface_cd_perfil_ativo", profile_code))
        if filters.get("group_role") == "S":
            values.append(("interface_papel_grupo", "S"))
        if filters.get("criterion_sequence") not in (None, ""):
            values.append(("interface_nr_seq_criterio", filters["criterion_sequence"]))
        _append_interface_pagination(values, filters)
        return ";".join(f"{key}={value}" for key, value in values) + ";"

    date_type = {
        "receivedDate": "4",
        "startDate": "1",
        "endDate": "2",
        "deadlineDate": "5",
    }.get(
        str(filters.get("date_filter") or "0"), str(filters.get("date_filter") or "0")
    )
    values: list[tuple[str, Any]] = []
    analysis_situation = str(filters.get("analysis_situation", 0))
    if analysis_situation not in {"0", "1", "2"}:
        analysis_situation = "0"
    values.extend(
        [
            ("situacao_analise_rg.ItemIndex", analysis_situation),
            ("analise_lib_automatic_cb.checked", "0"),
            ("analise_sem_grup_vin_cb.checked", "0"),
            ("ie_buscar_guias_atend_cb.checked", "0"),
            ("nr_seq_ocorrencia", ""),
        ]
    )
    if filters.get("value_filter"):
        values.append(("valor_filtro", filters["value_filter"]))
    if filters.get("amount_from") not in (None, ""):
        values.append(("valor_de", filters["amount_from"]))
    if filters.get("amount_to") not in (None, ""):
        values.append(("valor_ate", filters["amount_to"]))
    if analysis_situation in {"1", "2"} and filters.get("audit_username"):
        values.append(("nm_usuario_audit", filters["audit_username"]))
    optional_values = {
        "ie_tipo_guia": filters.get("guide_type"),
        "nr_seq_lote_analise": filters.get("batch_number"),
        "nr_seq_protocolo": filters.get("batch_protocol"),
        "nr_protocolo_prestador": filters.get("provider_protocol"),
        "nr_seq_grupo_auditor_atual": filters.get("responsible_group"),
        # Metadado da interface para filtrar auditorias pelo papel dos grupos.
        "interface_papel_grupo": filters.get("group_role"),
        # O package nativo filtra a carteirinha pelo campo cd_usuario_plano.
        "cd_usuario_plano": filters.get("beneficiary_code"),
        # O filtro da interface recebe CD_PRESTADOR; o package resolve para NR_SEQUENCIA.
        "interface_cd_prestador": filters.get("provider_code"),
        "cd_guia": filters.get("operator_guide"),
    }
    values.extend(
        (key, value)
        for key, value in optional_values.items()
        if value not in (None, "")
    )
    if profile_code is not None:
        # Metadado interno de sessão; a procedure o remove antes da chamada nativa do Tasy.
        values.append(("interface_cd_perfil_ativo", profile_code))
    if filters.get("criterion_sequence") not in (None, ""):
        values.append(("interface_nr_seq_criterio", filters["criterion_sequence"]))
    raw_status_codes = [
        str(code)
        for code in filters.get("status_codes", [])
        if str(code) != "ETAPA_ANTERIOR_AUDITORIA_TECNICA"
    ]
    status_codes = [
        code
        for code in raw_status_codes
        if code in {"A", "C", "D", "G", "J", "L", "P", "S", "T", "X"}
    ]
    if status_codes:
        quoted_codes = ",".join(f"'{code}'" for code in status_codes)
        values.append(("ds_status", f"and IE_STATUS in ({quoted_codes})"))
    generated_status_codes = [
        code
        for code in raw_status_codes
        if code == "AUDITORIA_TECNICA_FINALIZADA"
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
        values.extend(
            [
                ("dt_de", format_tasy_date(filters.get("date_from"))),
                ("dt_ate", format_tasy_date(filters.get("date_to"))),
            ]
        )
    values.extend(
        [("ie_pcmso_cb.checked", "0"), ("ie_beneficiario_pcmso_cb.checked", "0")]
    )
    _append_interface_pagination(values, filters)
    return ";".join(f"{key}={value}" for key, value in values) + ";"
