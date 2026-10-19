"""Contratos dos filtros salvos nas telas de Cadastros."""

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

CatalogFilterContext = Literal[
    "classifications",
    "groups",
    "profiles",
    "discount_reasons",
    "tiss_glosa_reasons",
    "release_reasons",
    "interchange_doctors",
    "interchange_nurse_physician",
    "user_auditors",
    "occurrences",
]


class CatalogFilterPreferencePayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    filters: dict[str, Any] = Field(
        description="Filtros da tela, armazenados como um objeto JSON."
    )
