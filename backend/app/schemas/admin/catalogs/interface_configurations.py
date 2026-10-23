"""Payloads das configurações globais da interface."""

from typing import Literal

from pydantic import BaseModel, Field


class ShowAuditValuesPayload(BaseModel):
    enabled: bool


class ShowProfileSwitcherPayload(BaseModel):
    enabled: bool


class DiscountQuantityInputPayload(BaseModel):
    mode: Literal["discounted", "released"]


class DefaultReleaseMotivePayload(BaseModel):
    motive_id: int = Field(gt=0)


class DefaultGlosaMotivePayload(BaseModel):
    motive_id: int = Field(gt=0)


class HonorariaExpenseTypePayload(BaseModel):
    revenue_group_id: int = Field(gt=0)
