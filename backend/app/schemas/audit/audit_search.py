"""Payloads dos filtros de pesquisa de auditorias."""

from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field


class AuditSearchPayload(BaseModel):
    nr_seq_analise: int | None = None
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
