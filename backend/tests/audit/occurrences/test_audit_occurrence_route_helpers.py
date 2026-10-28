import pytest
from fastapi import HTTPException

from app.routers.audit.items.audit_occurrence_route_helpers import (
    _validate_occurrence_item_context,
    _validate_opinion_item_context,
)


@pytest.mark.parametrize(
    ("procedure_id", "material_id", "participant_id"),
    [
        (None, None, None),
        (42, None, None),
        (None, 84, None),
        (42, None, 7),
    ],
)
def test_occurrence_context_accepts_account_or_single_item_context(
    procedure_id, material_id, participant_id
):
    assert (
        _validate_occurrence_item_context(procedure_id, material_id, participant_id)
        is None
    )


@pytest.mark.parametrize(
    ("procedure_id", "material_id", "participant_id", "message"),
    [
        (42, 84, None, "Material não pode ser combinado"),
        (None, 84, 7, "Material não pode ser combinado"),
        (None, None, 7, "Participante exige o procedimento pai"),
    ],
)
def test_occurrence_context_rejects_ambiguous_item_hierarchy(
    procedure_id, material_id, participant_id, message
):
    with pytest.raises(HTTPException, match=message) as error:
        _validate_occurrence_item_context(procedure_id, material_id, participant_id)
    assert error.value.status_code == 422


@pytest.mark.parametrize(
    ("procedure_id", "material_id", "participant_id"),
    [(None, None, None), (42, 84, None), (42, 84, 7)],
)
def test_opinion_context_requires_exactly_one_item_identifier(
    procedure_id, material_id, participant_id
):
    with pytest.raises(HTTPException) as error:
        _validate_opinion_item_context(procedure_id, material_id, participant_id)
    assert error.value.status_code == 422
    assert "exatamente um identificador" in error.value.detail


@pytest.mark.parametrize(
    ("procedure_id", "material_id", "participant_id"),
    [(42, None, None), (None, 84, None), (None, None, 7)],
)
def test_opinion_context_accepts_procedure_material_or_participant(
    procedure_id, material_id, participant_id
):
    assert (
        _validate_opinion_item_context(procedure_id, material_id, participant_id)
        is None
    )
