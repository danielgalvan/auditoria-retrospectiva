"""Payloads das configurações globais da interface."""

from typing import Literal

from pydantic import BaseModel


class ShowAuditValuesPayload(BaseModel):
    enabled: bool


class DiscountQuantityInputPayload(BaseModel):
    mode: Literal["discounted", "released"]


class RoleAssignmentModePayload(BaseModel):
    mode: Literal["profile", "user"]


class ShowProfileSwitcherPayload(BaseModel):
    enabled: bool
