from typing import Literal

from pydantic import BaseModel, Field


class OccurrenceConfigurationPayload(BaseModel):
    occurrence_type: Literal["A", "P"] | None
    enabled: bool


class OccurrenceProtocolInformationPayload(BaseModel):
    technical_description: str | None = Field(default=None, max_length=100_000)
    show_technical_description: bool = False
    indications: str | None = Field(default=None, max_length=100_000)
    show_indications: bool = False
    release_criteria: str | None = Field(default=None, max_length=100_000)
    show_release_criteria: bool = False
    remuneration_criteria: str | None = Field(default=None, max_length=100_000)
    show_remuneration_criteria: bool = False
    exchange_remuneration_criteria: str | None = Field(default=None, max_length=100_000)
    show_exchange_remuneration_criteria: bool = False
    references: str | None = Field(default=None, max_length=100_000)
    show_references: bool = False
