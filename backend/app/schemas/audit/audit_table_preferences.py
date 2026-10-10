"""Contratos para carregar e salvar preferências da listagem de auditorias."""

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

PreferenceType = Literal["layout", "multi_sort"]
PreferenceSource = Literal["auto", "user", "profile", "area", "system"]
PreferenceScope = Literal["user", "profile", "area"]
PreferenceContext = Literal["audit_list", "billing_items", "account_details"]


class AuditTablePreferencePayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    preference: dict[str, Any] = Field(
        description="Objeto JSON do layout ou da ordenação múltipla."
    )
