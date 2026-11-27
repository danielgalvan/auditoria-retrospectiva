from typing import Literal

from pydantic import BaseModel, Field, model_validator


class GroupAuditorRolePayload(BaseModel):
    role: Literal["G", "E", "M", "S"] | None = Field(
        default=None,
        description=(
            "Papel: G (Gestão), E (Enfermagem), M (Médica) "
            "ou S (Análise de Segunda Consulta)."
        ),
    )
    active: bool = True

    @model_validator(mode="after")
    def require_role_for_active_configuration(self):
        if self.active and self.role is None:
            raise ValueError("Informe o papel para manter a configuração ativa.")
        return self


class GroupAuditorBulkRolePayload(BaseModel):
    group_sequences: list[int] = Field(min_length=1, max_length=1000)
    role: Literal["G", "E", "M", "S"]

    @model_validator(mode="after")
    def validate_group_sequences(self):
        if any(sequence <= 0 for sequence in self.group_sequences):
            raise ValueError("Os códigos dos grupos devem ser positivos.")
        if len(set(self.group_sequences)) != len(self.group_sequences):
            raise ValueError("A lista contém grupos duplicados.")
        return self


class GroupAuditorBulkResetPayload(BaseModel):
    group_sequences: list[int] = Field(min_length=1, max_length=1000)

    @model_validator(mode="after")
    def validate_group_sequences(self):
        if any(sequence <= 0 for sequence in self.group_sequences):
            raise ValueError("Os códigos dos grupos devem ser positivos.")
        if len(set(self.group_sequences)) != len(self.group_sequences):
            raise ValueError("A lista contém grupos duplicados.")
        return self


class GroupClassificationStatusPayload(BaseModel):
    active: bool
