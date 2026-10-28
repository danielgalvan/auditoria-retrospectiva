import pytest

from app.schemas.audit.billing_item_glosa import (
    BillingItemBatchEntry,
    BillingItemBatchPayload,
)
from app.services.audit.items.billing_item_batch_actions import execute_billing_item_entry


class FakeConnection:
    pass


def make_item(**overrides):
    values = {
        "client_id": "item-1",
        "account_number": 5546,
        "procedure_account_id": 36975,
        "material_account_id": None,
        "procedure_participant_id": None,
        "billed_quantity": 5,
        "discounted_quantity": 2,
        "released_quantity": 3,
        "work_item_id": None,
    }
    values.update(overrides)
    return BillingItemBatchEntry(**values)


def invoke(operation, item=None, **payload_values):
    calls = []
    payload = BillingItemBatchPayload(
        operation=operation,
        motive_id=18,
        tiss_motive_id=1707 if operation in {"gloss", "release", "undo_release"} else None,
        notes="  Nota  ",
        items=[item or make_item()],
        **payload_values,
    )
    result = execute_billing_item_entry(
        FakeConnection(),
        audit_number=3702,
        transaction_id=865,
        payload=payload,
        item=item or make_item(),
        establishment=1,
        responsible_group=62,
        username="t3590",
        add_tiss_glosa=lambda *args, **kwargs: calls.append(("tiss", kwargs)),
        activate_occurrences=lambda *args: calls.append(("activate", args)),
        gloss_item=lambda *args, **kwargs: calls.append(("gloss", kwargs)),
        release_item=lambda *args, **kwargs: calls.append(("release", kwargs)),
        revert_participant_glosa=lambda *args, **kwargs: calls.append(("revert", kwargs)) or 866,
    )
    return calls, result


def test_gloss_adds_tiss_occurrence_then_glosses_only_pending_quantity():
    calls, result = invoke("gloss")

    assert [call[0] for call in calls] == ["tiss", "activate", "gloss"]
    assert calls[0][1]["tiss_motive_id"] == 1707
    assert calls[2][1]["discounted_quantity"] == 2
    assert calls[2][1]["notes"] == "Nota"
    assert result == {"transaction_id": 865}


def test_release_requires_positive_pending_quantity_and_passes_release_quantity():
    calls, _ = invoke("release")
    assert [call[0] for call in calls] == ["tiss", "activate", "release"]
    assert calls[-1][1]["released_quantity"] == 3

    with pytest.raises(ValueError, match="quantidade pendente"):
        invoke("release", make_item(released_quantity=0))


def test_undo_gloss_releases_full_item_without_creating_another_tiss_glosa():
    calls, _ = invoke("undo_gloss")
    assert [call[0] for call in calls] == ["release"]
    assert calls[0][1]["released_quantity"] == 5


def test_undo_gloss_reverts_participant_and_returns_updated_transaction():
    participant = make_item(
        procedure_participant_id=7652,
        billed_quantity=1,
        work_item_id=10,
    )
    calls, result = invoke("undo_gloss", participant)

    assert [call[0] for call in calls] == ["revert"]
    assert calls[0][1]["procedure_participant_id"] == 7652
    assert calls[0][1]["work_item_id"] == 10
    assert result["transaction_id"] == 866


def test_participant_requires_identifiers_to_revert_and_uses_total_quantity_for_gloss():
    participant = make_item(procedure_participant_id=7652, billed_quantity=1)
    with pytest.raises(ValueError, match="identificar o participante"):
        invoke("undo_gloss", participant)

    calls, _ = invoke("gloss", participant)
    assert calls[-1][1]["discounted_quantity"] == 1


def test_reuses_existing_tiss_glosa_only_for_the_known_duplicate_error():
    calls = []
    payload = BillingItemBatchPayload(
        operation="gloss",
        motive_id=18,
        tiss_motive_id=1707,
        items=[make_item()],
    )
    result = execute_billing_item_entry(
        FakeConnection(),
        audit_number=3702,
        transaction_id=865,
        payload=payload,
        item=make_item(),
        establishment=1,
        responsible_group=62,
        username="t3590",
        add_tiss_glosa=lambda *a, **k: (_ for _ in ()).throw(
            ValueError("Glosa TISS já está ativo para o item")
        ),
        activate_occurrences=lambda *args: calls.append("activate"),
        gloss_item=lambda *args, **kwargs: calls.append("gloss"),
        release_item=lambda *args, **kwargs: None,
        revert_participant_glosa=lambda *args, **kwargs: None,
    )
    assert calls == ["activate", "gloss"]
    assert result["transaction_id"] == 865

    with pytest.raises(ValueError, match="Erro independente"):
        execute_billing_item_entry(
            FakeConnection(),
            audit_number=3702,
            transaction_id=865,
            payload=payload,
            item=make_item(),
            establishment=1,
            responsible_group=62,
            username="t3590",
            add_tiss_glosa=lambda *a, **k: (_ for _ in ()).throw(ValueError("Erro independente")),
            activate_occurrences=lambda *args: None,
            gloss_item=lambda *args, **kwargs: None,
            release_item=lambda *args, **kwargs: None,
            revert_participant_glosa=lambda *args, **kwargs: None,
        )
