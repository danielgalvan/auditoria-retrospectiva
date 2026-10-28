"""Entradas para registrar a decisão de liberação de um item faturado."""

from typing import Literal
from uuid import UUID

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


class BillingItemBatchEntry(BillingItemContext):
    client_id: str = Field(min_length=1, max_length=120)
    billed_quantity: float = Field(ge=0)
    discounted_quantity: float | None = Field(default=None, ge=0)
    released_quantity: float | None = Field(default=None, ge=0)
    work_item_id: int | None = Field(default=None, gt=0)


class BillingItemBatchPayload(BaseModel):
    operation: Literal["gloss", "undo_gloss", "release", "undo_release"]
    operation_id: UUID | None = None
    purpose: Literal["selected_items", "total_gloss", "total_undo_gloss"] = "selected_items"
    display_details: dict[str, str] = Field(default_factory=dict)
    items: list[BillingItemBatchEntry] = Field(min_length=1, max_length=2000)
    motive_id: int = Field(gt=0)
    tiss_motive_id: int | None = Field(default=None, gt=0)
    notes: str = Field(default="", max_length=4000)
