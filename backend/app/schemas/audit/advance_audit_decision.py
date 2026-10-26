"""Entradas para decisões em itens de guias de autorização antecipada."""

from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field


class AdvanceAuditItemContext(BaseModel):
    guide_sequence: int = Field(gt=0)
    item_sequence: int = Field(gt=0)
    item_type: Literal["PROCEDIMENTO", "MATERIAL"]


class AdvanceAuditItemDecisionPayload(AdvanceAuditItemContext):
    authorized_quantity: Decimal = Field(ge=0, max_digits=15, decimal_places=4)
    notes: str = Field(min_length=1, max_length=4000)


class AdvanceAuditItemReversalPayload(AdvanceAuditItemContext):
    pass


class AdvanceAuditOccurrenceStatusPayload(AdvanceAuditItemContext):
    occurrence_sequence: int = Field(gt=0)
    occurrence_type: Literal["G", "O"]
    active: bool
