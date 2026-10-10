"""Payloads para atualização da conferência dos itens faturados."""

from typing import Literal

from pydantic import BaseModel, Field


class BillingItemCheckUpdate(BaseModel):
    item_type: Literal["P", "M"]
    source_id: int = Field(ge=1)
    checked: bool


class BillingItemCheckBulkUpdate(BaseModel):
    checked: bool
