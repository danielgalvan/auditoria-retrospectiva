"""Payloads de autenticação e sessão."""

from pydantic import BaseModel, Field


class LoginPayload(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=256)
    connection: str
    computerName: str | None = None
    osUsername: str | None = None
    scope: str = "WTASY"
    timezone: str = "America/Sao_Paulo"
    ipMachine: str | None = None
