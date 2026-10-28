from app.schemas.audit.billing_item_glosa import (
    BillingItemBatchEntry,
    BillingItemBatchPayload,
)
from app.services.audit.items import billing_item_batch as batch


class FakeConnection:
    def __init__(self):
        self.rollbacks = 0

    def rollback(self):
        self.rollbacks += 1


def make_entry(client_id, *, participant_id=None, procedure_id=36975, **overrides):
    values = {
        "client_id": client_id,
        "account_number": 5546,
        "procedure_account_id": procedure_id,
        "material_account_id": None,
        "procedure_participant_id": participant_id,
        "billed_quantity": 4 if participant_id is None else 1,
        "discounted_quantity": 2,
        "released_quantity": 2,
        "work_item_id": 10 if participant_id else None,
    }
    values.update(overrides)
    return BillingItemBatchEntry(**values)


def run_batch(monkeypatch, operation, items):
    calls = []
    monkeypatch.setattr(
        batch,
        "add_tiss_glosa_to_billing_item",
        lambda *_args, **kwargs: calls.append(("tiss", kwargs["procedure_participant_id"])),
    )
    monkeypatch.setattr(
        batch,
        "activate_audit_occurrences",
        lambda *_args: calls.append(("activate", None)),
    )
    monkeypatch.setattr(
        batch,
        "gloss_billing_item",
        lambda *_args, **kwargs: calls.append(
            ("gloss", kwargs["procedure_participant_id"], kwargs["discounted_quantity"])
        ),
    )
    monkeypatch.setattr(
        batch,
        "release_billing_item",
        lambda *_args, **kwargs: calls.append(
            ("release", kwargs["procedure_participant_id"], kwargs["released_quantity"])
        ),
    )
    monkeypatch.setattr(
        batch,
        "revert_honoraria_participant_glosa",
        lambda *_args, **kwargs: calls.append(
            ("revert-participant", kwargs["procedure_participant_id"])
        )
        or 2080,
    )
    payload = BillingItemBatchPayload(
        operation=operation,
        items=items,
        motive_id=18,
        tiss_motive_id=1707 if operation in {"gloss", "release", "undo_release"} else None,
        notes=" Revisado ",
    )
    result = batch.execute_billing_item_batch(
        FakeConnection(),
        audit_number=3702,
        transaction_id=2077,
        payload=payload,
        establishment=1,
        responsible_group=62,
        username="t3076",
    )
    return calls, result


def test_batch_gloss_adds_tiss_and_applies_decision_for_each_item(monkeypatch):
    calls, result = run_batch(
        monkeypatch,
        "gloss",
        [make_entry("item-1", procedure_id=None, discounted_quantity=2)],
    )

    assert [call[0] for call in calls] == ["tiss", "activate", "gloss"]
    assert calls[-1] == ("gloss", None, 2)
    assert result["success"] is True
    assert [item["client_id"] for item in result["succeeded"]] == ["item-1"]
    assert result["elapsed_ms"] >= 0


def test_batch_release_adds_tiss_and_passes_released_quantity(monkeypatch):
    calls, result = run_batch(
        monkeypatch,
        "release",
        [make_entry("item-1", procedure_id=None, released_quantity=3)],
    )

    assert [call[0] for call in calls] == ["tiss", "activate", "release"]
    assert calls[-1] == ("release", None, 3)
    assert result["success"] is True


def test_batch_undo_gloss_releases_parent_then_reverts_participant(monkeypatch):
    calls, result = run_batch(
        monkeypatch,
        "undo_gloss",
        [
            make_entry("participant", participant_id=7652),
            make_entry("parent"),
        ],
    )

    assert calls == [("release", None, 4), ("revert-participant", 7652)]
    assert result["transaction_id"] == 2080
    assert result["success"] is True


def test_batch_undo_release_replaces_release_with_full_glosa(monkeypatch):
    calls, result = run_batch(
        monkeypatch,
        "undo_release",
        [make_entry("item-1", procedure_id=None, billed_quantity=4)],
    )

    assert [call[0] for call in calls] == ["tiss", "activate", "gloss"]
    assert calls[-1] == ("gloss", None, 4)
    assert result["success"] is True


def test_glosa_batch_does_not_gloss_parent_when_participant_fails(monkeypatch):
    calls = []
    monkeypatch.setattr(batch, "add_tiss_glosa_to_billing_item", lambda *_a, **_k: None)
    monkeypatch.setattr(batch, "activate_audit_occurrences", lambda *_a: None)

    def fail_participant(*_args, **kwargs):
        if kwargs["procedure_participant_id"]:
            raise ValueError("Participante inválido.")
        calls.append("parent-gloss")

    monkeypatch.setattr(batch, "gloss_billing_item", fail_participant)
    result = batch.execute_billing_item_batch(
        FakeConnection(),
        audit_number=3702,
        transaction_id=2077,
        payload=BillingItemBatchPayload(
            operation="gloss",
            motive_id=18,
            tiss_motive_id=1707,
            items=[make_entry("parent"), make_entry("participant", participant_id=7652)],
        ),
        establishment=1,
        responsible_group=62,
        username="t3076",
    )

    assert calls == []
    assert [failure["client_id"] for failure in result["failures"]] == [
        "parent",
        "participant",
    ]
    assert "não foi decidido porque a decisão de um participante falhou" in result["failures"][0]["message"]
    assert result["failures"][1]["message"] == "Participante inválido."
