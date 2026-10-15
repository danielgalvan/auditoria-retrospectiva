from pydantic import BaseModel, Field, model_validator


class TissGlosaReasonsBulkUpdatePayload(BaseModel):
    reason_sequences: list[int] = Field(min_length=1, max_length=1000)
    enabled: bool | None = None
    requires_opinion: bool | None = None

    @model_validator(mode="after")
    def validate_sequences(self):
        if self.enabled is None and self.requires_opinion is None:
            raise ValueError("Informe ao menos uma configuração para atualizar.")
        if any(sequence <= 0 for sequence in self.reason_sequences):
            raise ValueError("As sequências dos motivos devem ser positivas.")
        if len(set(self.reason_sequences)) != len(self.reason_sequences):
            raise ValueError("A lista contém motivos duplicados.")
        return self
