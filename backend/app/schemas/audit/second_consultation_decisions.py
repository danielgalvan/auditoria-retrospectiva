"""Payloads da ficha de Segunda Consulta."""

from typing import Literal

from pydantic import BaseModel, Field


class SecondConsultationDecisionPayload(BaseModel):
    nr_seq_guia: int = Field(gt=0)
    decision: Literal["sem_acao", "glosar", "liberar"]
    complement: str = Field(default="", max_length=4000)
