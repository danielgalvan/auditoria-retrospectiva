from datetime import date
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field, model_validator


class AuditCriterionProcedure(BaseModel):
    origin: str = Field(min_length=1, max_length=10)
    code: str = Field(min_length=1, max_length=30)
    description: str = Field(min_length=1, max_length=255)


class AuditCriterionPayload(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    rule_type: Literal["V", "P"]
    valid_from: date
    valid_to: date | None = None
    value_type: Literal["C", "L"] | None = None
    operator: Literal["LT", "EQ", "GT", "BT"] | None = None
    procedure_logic: Literal["O", "E"] | None = None
    minimum_value: Decimal | None = Field(default=None, ge=0)
    maximum_value: Decimal | None = Field(default=None, ge=0)
    procedures: list[AuditCriterionProcedure] = Field(default_factory=list, max_length=100)

    @model_validator(mode="after")
    def validate_rule(self):
        if self.valid_to is not None and self.valid_to < self.valid_from:
            raise ValueError("O fim da vigência não pode anteceder o início.")
        if self.rule_type == "V":
            if self.value_type is None or self.operator is None or self.minimum_value is None:
                raise ValueError("Preencha o tipo de valor e os limites do critério.")
            if self.operator == "BT":
                if self.maximum_value is None or self.maximum_value < self.minimum_value:
                    raise ValueError("Informe um valor máximo maior ou igual ao mínimo.")
            elif self.maximum_value is not None:
                raise ValueError("O valor máximo só é usado no operador Entre.")
            if self.procedures or self.procedure_logic is not None:
                raise ValueError("Critérios por valor não podem conter regras de procedimentos.")
        else:
            if not self.procedures:
                raise ValueError("Selecione ao menos um procedimento.")
            if self.procedure_logic is None:
                self.procedure_logic = "O"
            if self.value_type or self.operator or self.minimum_value is not None or self.maximum_value is not None:
                raise ValueError("Critérios por procedimento não podem conter regras de valor.")
            keys = {(item.origin.strip(), item.code.strip()) for item in self.procedures}
            if len(keys) != len(self.procedures):
                raise ValueError("O mesmo procedimento não pode ser adicionado duas vezes.")
        return self


class AuditCriterionStatusPayload(BaseModel):
    active: bool
