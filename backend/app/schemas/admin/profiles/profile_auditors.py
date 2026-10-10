from typing import Literal

from pydantic import BaseModel, Field, model_validator


class ProfileRolePayload(BaseModel):
    role: Literal["G", "E", "M"] | None = Field(
        default=None,
        description="Papel: G (Gestão), E (Enfermagem) ou M (Médica).",
    )
    active: bool = True

    @model_validator(mode="after")
    def require_role_for_active_configuration(self):
        if self.active and self.role is None:
            raise ValueError("Informe o papel para manter a configuração ativa.")
        return self


class ProfileBulkRolePayload(BaseModel):
    profile_codes: list[int] = Field(min_length=1, max_length=1000)
    role: Literal["G", "E", "M"]

    @model_validator(mode="after")
    def validate_profile_codes(self):
        if any(code <= 0 for code in self.profile_codes):
            raise ValueError("Os códigos dos perfis devem ser positivos.")
        if len(set(self.profile_codes)) != len(self.profile_codes):
            raise ValueError("A lista contém perfis duplicados.")
        return self

