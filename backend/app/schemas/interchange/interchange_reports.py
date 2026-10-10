import re
from datetime import date, datetime

from pydantic import BaseModel, Field, field_validator, model_validator


class InterchangeReportProcedurePayload(BaseModel):
    ie_origem_proced: int = Field(gt=0)
    cd_procedimento: int = Field(gt=0)
    ds_procedimento: str = ""
    dt_procedimento: date | None = None

    @field_validator("dt_procedimento", mode="before")
    @classmethod
    def validate_complete_date(cls, value):
        if value in (None, ""):
            return None
        if isinstance(value, date):
            return value
        if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
            raise ValueError("Informe a data completamente.")
        return value


class InterchangeReportDetailsPayload(BaseModel):
    model_config = {"extra": "allow"}

    @model_validator(mode="after")
    def validate_complete_dates(self):
        for field, value in (self.model_extra or {}).items():
            if field.startswith("DT_") and value not in (None, ""):
                if not isinstance(value, str) or not re.fullmatch(
                    r"\d{4}-\d{2}-\d{2}", value
                ):
                    raise ValueError(f"{field}: informe a data completamente.")
        return self


class InterchangeReportHeaderPayload(BaseModel):
    nr_seq_conta: int
    ie_conta_parcial: bool
    dt_periodo_inicio: datetime | None = None
    dt_periodo_fim: datetime | None = None
    nm_beneficiario: str = ""
    nr_requisicao: str = ""
    cd_beneficiario: str = ""
    dt_internacao: datetime | None = None
    dt_alta: datetime | None = None
    ds_idade: str = ""
    procedures: list[InterchangeReportProcedurePayload] = []
    details: InterchangeReportDetailsPayload = InterchangeReportDetailsPayload()

    @field_validator(
        "dt_periodo_inicio", "dt_periodo_fim", "dt_internacao", "dt_alta", mode="before"
    )
    @classmethod
    def validate_complete_datetime(cls, value):
        if value in (None, ""):
            return None
        if isinstance(value, datetime):
            return value
        if not isinstance(value, str) or not re.fullmatch(
            r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?",
            value,
        ):
            raise ValueError("Informe a data e a hora completamente.")
        return value

    @model_validator(mode="after")
    def validate_required_report_fields(self):
        details = self.details.model_extra or {}
        question_fields = (
            ("IE_PROCED_PRINC_AUT", "DS_PROCED_PRINC_AUT", "no"),
            ("IE_ALT_PROCED_ATEND", "DS_ALT_PROCED_ATEND", "yes"),
            ("IE_QUIMIO_DIFERENTE_UTIL", "DS_QUIMIO_DIFERENTE_UTIL", "yes"),
            ("IE_ALT_CIRURGICO_ADIC_PROC", "DS_ALT_CIRURGICO_ADIC_PROC", "yes"),
            ("IE_ALT_CIRURGICO_EXC_PROC", "DS_ALT_CIRURGICO_EXC_PROC", "yes"),
            ("IE_ALT_CIRURGICO_MOD_TEC", "DS_ALT_CIRURGICO_MOD_TEC", "yes"),
            ("IE_ALT_CIRURGICO_ADIC_OPME", "DS_ALT_CIRURGICO_ADIC_OPME", "yes"),
            ("IE_ALT_CIRURGICO_EXC_OPME", "DS_ALT_CIRURGICO_EXC_OPME", "yes"),
        )
        for flag_field, justification_field, required_value in question_fields:
            flag = str(details.get(flag_field, "")).lower()
            required = flag in (
                {"yes", "s"} if required_value == "yes" else {"no", "n"}
            )
            if required and not str(details.get(justification_field) or "").strip():
                raise ValueError(f"{justification_field}: campo obrigatório.")
        utilization_fields = (
            ("IE_ANTIBIOTICO", "DS_ANTIBIOTICO", "DS_ANTIBIOTICO_POSOLOGIA"),
            ("IE_ANTIFUNGICO", "DS_ANTIFUNGICO", "DS_ANTIFUNGICO_POSOLOGIA"),
            ("IE_IMUNOBIOLOGICO", "DS_IMUNOBIOLOGICO", "DS_IMUNOBIO_POSOLOGIA"),
            ("IE_SANGUE", "DS_SANGUE", "DS_SANGUE_POSOLOGIA"),
            ("IE_OPME_PROC", "DS_OPME_PROC", "DS_OPME_PROC_POSOLOGIA"),
            ("IE_NUTRICAO_PROC", "DS_NUTRICAO_PROC", "DS_NUTRICAO_PROC_POSOLOGIA"),
            ("IE_TERAPIA_RENAL", "DS_TERAPIA_RENAL", "DS_TERAPIA_RENAL_POSOLOGIA"),
            ("IE_CURATIVO_ESPEC", "DS_CURATIVO_ESPEC", "DS_CURATIVO_ESPEC_POSOLOGIA"),
            ("IE_GASOTERAPIA", "DS_GASOTERAPIA", "DS_GASOTERAPIA_POSOLOGIA"),
            ("IE_ANATOMOPATOLOGICO", "DS_ANATOMOPATOLOGICO", "DS_ANATOMOP_POSOLOGIA"),
            ("IE_OXIGENIO_HIPER", "DS_OXIGENIO_HIPER", "DS_OXIGENIO_HIPER_POSOLOGIA"),
        )
        for flag_field, description_field, posology_field in utilization_fields:
            if str(details.get(flag_field, "")).lower() in {"yes", "s"}:
                if not str(details.get(description_field) or "").strip():
                    raise ValueError(f"{description_field}: campo obrigatório.")
                if not str(details.get(posology_field) or "").strip():
                    raise ValueError(f"{posology_field}: campo obrigatório.")
        return self
