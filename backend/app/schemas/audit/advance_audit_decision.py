"""Entradas para decisões em itens de guias de autorização antecipada."""

from typing import Literal

from pydantic import BaseModel, Field


class AdvanceAuditItemContext(BaseModel):
    guide_sequence: int = Field(gt=0)
    item_sequence: int = Field(gt=0)
    item_type: Literal["PROCEDIMENTO", "MATERIAL"]


class AdvanceAuditItemGlosaPayload(AdvanceAuditItemContext):
    motive_id: int = Field(gt=0)
    notes: str = Field(default="", max_length=4000)


class AdvanceAuditItemReversalPayload(AdvanceAuditItemContext):
    pass


class AdvanceAuditOccurrenceStatusPayload(AdvanceAuditItemContext):
    occurrence_sequence: int = Field(gt=0)
    occurrence_type: Literal["G", "O"]
    active: bool
