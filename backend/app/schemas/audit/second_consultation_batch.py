"""Payload para decisão em lote na Segunda Consulta."""

from typing import Literal

from pydantic import BaseModel, Field


class SecondConsultationBatchPayload(BaseModel):
    search_id: str = Field(min_length=1, max_length=128)
    scope: Literal["selected", "unselected"]
    decision: Literal["glosar", "liberar"]
    expected_pending_guide_count: int | None = Field(default=None, ge=0)
