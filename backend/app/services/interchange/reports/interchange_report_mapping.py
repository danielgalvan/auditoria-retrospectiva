"""Conversões entre cursores Oracle e o contrato do relatório de intercâmbio."""

from datetime import date, datetime
from typing import Any

INTERCHANGE_REPORT_INT_FIELDS = (
    "NR_SEQ_GRUPO_MEMBRO_MED",
    "IE_PROCED_PRINC_AUT",
    "DS_PROCED_PRINC_AUT",
    "DT_PROCED_PRINC_AUT",
    "IE_ALT_PROCED_ATEND",
    "DS_ALT_PROCED_ATEND",
    "DT_ALT_PROCED_ATEND",
    "IE_QUIMIO_DIFERENTE_UTIL",
    "DS_QUIMIO_DIFERENTE_UTIL",
    "DT_QUIMIO_DIFERENTE_UTIL",
    "IE_ALT_CIRURGICO_ADIC_PROC",
    "DS_ALT_CIRURGICO_ADIC_PROC",
    "DT_ALT_CIRURGICO_ADIC_PROC",
    "IE_ALT_CIRURGICO_EXC_PROC",
    "DS_ALT_CIRURGICO_EXC_PROC",
    "DT_ALT_CIRURGICO_EXC_PROC",
    "IE_ALT_CIRURGICO_MOD_TEC",
    "DS_ALT_CIRURGICO_MOD_TEC",
    "DT_ALT_CIRURGICO_MOD_TEC",
    "IE_ALT_CIRURGICO_ADIC_OPME",
    "DS_ALT_CIRURGICO_ADIC_OPME",
    "DT_ALT_CIRURGICO_ADIC_OPME",
    "IE_ALT_CIRURGICO_EXC_OPME",
    "DS_ALT_CIRURGICO_EXC_OPME",
    "DT_ALT_CIRURGICO_EXC_OPME",
    "DS_INDICACAO_CLINICA",
    "DS_EVOLUCAO_CLINICA",
    "DS_JUSTIFICATIVA",
    "IE_ANTIBIOTICO",
    "DS_ANTIBIOTICO",
    "DS_ANTIBIOTICO_POSOLOGIA",
    "IE_ANTIFUNGICO",
    "DS_ANTIFUNGICO",
    "DS_ANTIFUNGICO_POSOLOGIA",
    "IE_IMUNOBIOLOGICO",
    "DS_IMUNOBIOLOGICO",
    "DS_IMUNOBIO_POSOLOGIA",
    "IE_SANGUE",
    "DS_SANGUE",
    "DS_SANGUE_POSOLOGIA",
    "IE_OPME_PROC",
    "DS_OPME_PROC",
    "DS_OPME_PROC_POSOLOGIA",
    "IE_NUTRICAO_PROC",
    "DS_NUTRICAO_PROC",
    "DS_NUTRICAO_PROC_POSOLOGIA",
    "IE_TERAPIA_RENAL",
    "DS_TERAPIA_RENAL",
    "DS_TERAPIA_RENAL_POSOLOGIA",
    "IE_CURATIVO_ESPEC",
    "DS_CURATIVO_ESPEC",
    "DS_CURATIVO_ESPEC_POSOLOGIA",
    "IE_GASOTERAPIA",
    "DS_GASOTERAPIA",
    "DS_GASOTERAPIA_POSOLOGIA",
    "IE_ANATOMOPATOLOGICO",
    "DS_ANATOMOPATOLOGICO",
    "DS_ANATOMOP_POSOLOGIA",
    "IE_OXIGENIO_HIPER",
    "DS_OXIGENIO_HIPER",
    "DS_OXIGENIO_HIPER_POSOLOGIA",
    "DS_ACAO_AUDITORIA",
)


def format_datetime(value: datetime | None) -> str:
    return value.strftime("%Y-%m-%dT%H:%M") if value else ""


def format_date(value: date | None) -> str:
    return value.strftime("%Y-%m-%d") if value else ""


def map_details(row: tuple[Any, ...] | None) -> dict[str, Any]:
    mapped = {}
    for field, value in zip(INTERCHANGE_REPORT_INT_FIELDS, row or (), strict=False):
        if value is None:
            continue
        mapped[field] = (
            ("yes" if value == "S" else "no")
            if field.startswith("IE_") and value in {"S", "N"}
            else format_date(value) if field.startswith("DT_") else str(value)
        )
    return mapped
