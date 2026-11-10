"""Dados da decisão antecipada que será copiada para uma análise de cobrança."""

from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field, model_validator


class BillingAdvanceAuditDecisionPayload(BaseModel):
    account_number: int = Field(gt=0)
    procedure_account_id: int | None = Field(default=None, gt=0)
    material_account_id: int | None = Field(default=None, gt=0)
    source_analysis_number: int = Field(gt=0)
    guide_sequence: int = Field(gt=0)
    guide_item_sequence: int = Field(gt=0)
    item_type: Literal["PROCEDIMENTO", "MATERIAL"]
    authorized_quantity: Decimal = Field(ge=0, max_digits=15, decimal_places=4)
    notes: str = Field(min_length=1, max_length=4000)
    glosa_sequences: list[int] = Field(default_factory=list, max_length=100)

    @model_validator(mode="after")
    def validate_account_item(self):
        if bool(self.procedure_account_id) == bool(self.material_account_id):
            raise ValueError("Informe somente o item de procedimento ou o item de material.")
        if self.item_type == "PROCEDIMENTO" and self.procedure_account_id is None:
            raise ValueError("Tipo de item incompatível com o identificador de cobrança.")
        if self.item_type == "MATERIAL" and self.material_account_id is None:
            raise ValueError("Tipo de item incompatível com o identificador de cobrança.")
        return self
