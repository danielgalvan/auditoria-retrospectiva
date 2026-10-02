from typing import Literal

from pydantic import BaseModel, Field, model_validator

MotiveType = Literal["N", "S"]


class DiscountReasonUpdatePayload(BaseModel):
    active: bool
    requires_opinion: bool
    opinion: str | None = Field(default=None, max_length=4000)


class DiscountReasonBulkUpdatePayload(BaseModel):
    motive_sequences: list[int] = Field(min_length=1, max_length=1000)
    active: bool | None = None
    requires_opinion: bool | None = None

    @model_validator(mode="after")
    def validate_changes(self):
        if self.active is None and self.requires_opinion is None:
            raise ValueError("Informe ao menos uma configuração para alterar.")
        if any(sequence <= 0 for sequence in self.motive_sequences):
            raise ValueError("Os códigos dos motivos devem ser positivos.")
        if len(set(self.motive_sequences)) != len(self.motive_sequences):
            raise ValueError("A lista contém motivos duplicados.")
        return self
