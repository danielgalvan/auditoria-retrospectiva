from typing import Literal

from pydantic import BaseModel, Field, field_validator


def _normalize_usernames(usernames: list[str]) -> list[str]:
    normalized = [username.strip().upper() for username in usernames]
    if any(not username for username in normalized):
        raise ValueError("Informe usuários válidos.")
    if len(set(normalized)) != len(normalized):
        raise ValueError("A lista contém usuários duplicados.")
    return normalized


class UserAuditorBulkRolePayload(BaseModel):
    usernames: list[str] = Field(min_length=1, max_length=1000)
    role: Literal["G", "E", "M", "V"]

    @field_validator("usernames")
    @classmethod
    def normalize_usernames(cls, usernames: list[str]) -> list[str]:
        return _normalize_usernames(usernames)


class UserAuditorBulkDeletePayload(BaseModel):
    usernames: list[str] = Field(min_length=1, max_length=1000)

    @field_validator("usernames")
    @classmethod
    def normalize_usernames(cls, usernames: list[str]) -> list[str]:
        return _normalize_usernames(usernames)
