"""Payloads das configurações globais da interface."""

from typing import Literal

from pydantic import BaseModel, Field


class ShowAuditValuesPayload(BaseModel):
    enabled: bool


class DiscountQuantityInputPayload(BaseModel):
    mode: Literal["discounted", "released"]


class ShowProfileSwitcherPayload(BaseModel):
    enabled: bool


class DefaultReleaseMotivePayload(BaseModel):
    motive_id: int = Field(gt=0)
