"""Payloads das configurações globais da interface."""

from pydantic import BaseModel


class ShowAuditValuesPayload(BaseModel):
    enabled: bool
