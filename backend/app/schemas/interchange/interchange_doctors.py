from typing import Literal

from pydantic import BaseModel, Field, model_validator


class InterchangeDoctorActivePayload(BaseModel):
    active: bool


class InterchangeDoctorBulkRolePayload(BaseModel):
    member_sequences: list[int] = Field(min_length=1, max_length=1000)
    role: Literal["G", "E", "M"]

    @model_validator(mode="after")
    def validate_member_sequences(self):
        if any(sequence <= 0 for sequence in self.member_sequences):
            raise ValueError("Os códigos dos usuários devem ser positivos.")
        if len(set(self.member_sequences)) != len(self.member_sequences):
            raise ValueError("A lista contém usuários duplicados.")
        return self


class InterchangeNursePhysicianLinkPayload(BaseModel):
    doctor_member_sequence: int | None = Field(default=None, gt=0)
    active: bool = False

    @model_validator(mode="after")
    def validate_active_link(self):
        if self.active and self.doctor_member_sequence is None:
            raise ValueError("Selecione um médico antes de habilitar o vínculo.")
        return self
