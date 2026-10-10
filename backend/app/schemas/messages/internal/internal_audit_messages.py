from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator


class InternalAuditMessagePayload(BaseModel):
    message: str = Field(min_length=1, max_length=4000)


class InternalAuditMessageReleasePayload(BaseModel):
    recipient_type: Literal["all", "group", "user"] = "all"
    group_id: int | None = Field(default=None, gt=0)
    username: str | None = Field(default=None, max_length=255)

    @field_validator("username")
    @classmethod
    def normalize_username(cls, username):
        return username.strip() if username is not None else None

    @model_validator(mode="after")
    def validate_recipient(self):
        if self.recipient_type == "group" and self.group_id is None:
            raise ValueError("Selecione o grupo destinatário.")
        if self.recipient_type == "user" and not self.username:
            raise ValueError("Selecione o usuário destinatário.")
        if self.recipient_type == "all" and (self.group_id is not None or self.username):
            raise ValueError("Não informe grupo ou usuário quando o destinatário for Todos.")
        if self.recipient_type == "group" and self.username:
            raise ValueError("Não informe usuário quando o destinatário for um grupo.")
        if self.recipient_type == "user" and self.group_id is not None:
            raise ValueError("Não informe grupo quando o destinatário for um usuário.")
        return self
