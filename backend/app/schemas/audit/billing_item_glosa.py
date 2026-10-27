"""Entradas para registrar a decisão de liberação de um item faturado."""

from pydantic import BaseModel, Field


class BillingItemContext(BaseModel):
    account_number: int = Field(gt=0)
    procedure_account_id: int | None = Field(default=None, gt=0)
    material_account_id: int | None = Field(default=None, gt=0)
    procedure_participant_id: int | None = Field(default=None, gt=0)


class BillingItemReleasePayload(BillingItemContext):
    motive_id: int = Field(gt=0)
    released_quantity: float = Field(ge=0)
    notes: str = Field(default="", max_length=4000)


class BillingItemGlosaPayload(BillingItemContext):
    motive_id: int = Field(gt=0)
    discounted_quantity: float = Field(gt=0)
    notes: str = Field(default="", max_length=4000)


class BillingItemParticipantReversalPayload(BillingItemContext):
    procedure_account_id: int = Field(gt=0)
    procedure_participant_id: int = Field(gt=0)
    work_item_id: int = Field(gt=0)
    motive_id: int = Field(gt=0)
    notes: str = Field(default="", max_length=4000)


class BillingItemTissGlosaPayload(BillingItemContext):
    tiss_motive_id: int = Field(gt=0)
