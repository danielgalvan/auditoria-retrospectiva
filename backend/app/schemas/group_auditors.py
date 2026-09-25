from typing import Literal

from pydantic import BaseModel, Field, model_validator


class GroupAuditorRolePayload(BaseModel):
    role: Literal["G", "E", "M"] | None = Field(
        default=None,
        description="Papel: G (Gestor), E (Enfermeiro) ou M (Médico).",
    )
    active: bool = True

    @model_validator(mode="after")
    def require_role_for_active_configuration(self):
        if self.active and self.role is None:
            raise ValueError("Informe o papel para manter a configuração ativa.")
        return self


class GroupClassificationStatusPayload(BaseModel):
    active: bool
