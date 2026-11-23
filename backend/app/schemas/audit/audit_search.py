"""Payloads dos filtros de pesquisa de auditorias."""

from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field, model_validator


AuditSearchSortColumn = Literal[
    "status",
    "auditNumber",
    "responsible",
    "batch",
    "providerProtocolNumber",
    "batchProtocol",
    "operatorGuide",
    "accountType",
    "guideType",
    "group",
    "providerCode",
    "provider",
    "beneficiary",
    "cardNumber",
    "receivedDate",
    "attendanceDate",
    "startDate",
    "releasedDate",
    "analysisDeadline",
    "calculatedValue",
    "discountedValue",
    "releasedValue",
    "analysisOrigin",
    "beneficiaryType",
]


class AuditSearchSortCriterion(BaseModel):
    column_id: AuditSearchSortColumn
    direction: Literal["asc", "desc"]


class AuditSearchPayload(BaseModel):
    nr_seq_analise: int | None = None
    criterion_sequence: int | None = Field(default=None, gt=0)
    guide_type: str | None = None
    responsible_group: int | None = None
    group_role: Literal["G", "E", "M", "N", "O"] | None = None
    batch_number: int | None = None
    batch_protocol: int | None = None
    provider_protocol: str | None = None
    beneficiary_code: str | None = None
    provider_code: str | None = None
    status_codes: list[str] = Field(default_factory=list)
    analysis_situation: int = 0
    analysis_origin_scope: str | None = None
    value_filter: str | None = None
    amount_from: Decimal | None = None
    amount_to: Decimal | None = None
    operator_guide: str | None = None
    date_filter: str | None = None
    date_from: str | None = None
    date_to: str | None = None
    attendance_interval_days_from: int | None = Field(default=None, ge=0, le=2147483647)
    attendance_interval_days_to: int | None = Field(default=None, ge=0, le=2147483647)
    attendance_interval_operator: Literal["<", "<=", "=", ">=", ">"] | None = None
    attendance_interval_days: int | None = Field(default=None, ge=0, le=2147483647)
    page_number: int = Field(default=1, ge=1)
    page_size: int | None = Field(default=None, ge=1, le=100)
    page_only: bool = False
    search_id: str | None = Field(default=None, min_length=16, max_length=64)
    sort_criteria: list[AuditSearchSortCriterion] | None = Field(default=None, max_length=24)

    @model_validator(mode="after")
    def validate_filter_consistency(self):
        criteria = self.sort_criteria or []
        column_ids = [criterion.column_id for criterion in criteria]
        if len(column_ids) != len(set(column_ids)):
            raise ValueError("Cada coluna pode aparecer uma única vez na ordenação.")
        if (
            self.attendance_interval_days_from is not None
            and self.attendance_interval_days_to is not None
            and self.attendance_interval_days_to < self.attendance_interval_days_from
        ):
            raise ValueError(
                "O limite final do intervalo deve ser maior ou igual ao inicial."
            )
        if (self.attendance_interval_operator is None) != (
            self.attendance_interval_days is None
        ):
            raise ValueError(
                "Informe o comparador e a quantidade de dias do intervalo juntos."
            )
        return self
