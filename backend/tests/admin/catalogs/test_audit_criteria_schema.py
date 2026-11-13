from datetime import date
from decimal import Decimal

import pytest
from pydantic import ValidationError

from app.schemas.admin.catalogs.audit_criteria import AuditCriterionPayload


def test_value_criterion_accepts_optional_end_date_and_equal_range_boundaries():
    payload = AuditCriterionPayload.model_validate(
        {
            "name": "Valor de referência",
            "rule_type": "V",
            "valid_from": "2026-11-01",
            "valid_to": "2026-12-31",
            "value_type": "C",
            "operator": "BT",
            "minimum_value": "100.00",
            "maximum_value": "100.00",
        }
    )

    assert payload.valid_from == date(2026, 11, 1)
    assert payload.minimum_value == Decimal("100.00")
    assert payload.maximum_value == Decimal("100.00")


def test_procedure_criterion_requires_unique_code_and_origin_pairs():
    payload = AuditCriterionPayload.model_validate(
        {
            "name": "Procedimentos TUSS",
            "rule_type": "P",
            "valid_from": "2026-11-01",
            "procedures": [
                {"origin": "T", "code": "10101012", "description": "Consulta"},
                {"origin": "I", "code": "10101012", "description": "Consulta interna"},
            ],
        }
    )

    assert len(payload.procedures) == 2


@pytest.mark.parametrize(
    "changes",
    [
        {"valid_to": "2026-10-31"},
        {"maximum_value": "99.99"},
        {"maximum_value": "101.00"},
        {"procedures": [{"origin": "T", "code": "1", "description": "X"}]},
    ],
)
def test_value_criterion_rejects_invalid_dates_or_incompatible_rule_fields(changes):
    payload = {
        "name": "Regra de valor",
        "rule_type": "V",
        "valid_from": "2026-11-01",
        "value_type": "C",
        "operator": "LT",
        "minimum_value": "100.00",
    }
    payload.update(changes)

    with pytest.raises(ValidationError):
        AuditCriterionPayload.model_validate(payload)


def test_procedure_criterion_rejects_duplicate_and_missing_procedures():
    base = {
        "name": "Procedimentos",
        "rule_type": "P",
        "valid_from": "2026-11-01",
    }
    procedure = {"origin": "T", "code": "10101012", "description": "Consulta"}

    with pytest.raises(ValidationError):
        AuditCriterionPayload.model_validate({**base, "procedures": [procedure, procedure]})

    with pytest.raises(ValidationError):
        AuditCriterionPayload.model_validate(base)
