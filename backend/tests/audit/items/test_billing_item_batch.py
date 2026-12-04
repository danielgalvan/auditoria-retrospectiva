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
        "execute_billing_item_entry",
        lambda _connection, *, item, transaction_id, **_kwargs: calls.append(
            (operation, item.client_id, item.procedure_participant_id)
        )
        or {"transaction_id": 2080 if item.procedure_participant_id else transaction_id},
    )
    participant_first = operation in {"gloss", "undo_release"}
    monkeypatch.setattr(
        batch,
        "get_billing_item_batch_phases",
        lambda _connection, _operation, phase_items: {
            1: [
                item.client_id
                for item in phase_items
                if (item.procedure_participant_id is not None) == participant_first
            ],
            2: [
                item.client_id
                for item in phase_items
                if (item.procedure_participant_id is not None) != participant_first
            ],
        },
    )
    monkeypatch.setattr(
        batch,
        "get_billing_item_batch_blocked_items",
        lambda *_args: {},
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


def test_batch_gloss_sends_each_item_to_oracle_in_dependency_order(monkeypatch):
    calls, result = run_batch(
        monkeypatch,
        "gloss",
        [make_entry("item-1", procedure_id=None, discounted_quantity=2)],
    )

    assert calls == [("gloss", "item-1", None)]
    assert result["success"] is True
    assert [item["client_id"] for item in result["succeeded"]] == ["item-1"]
    assert result["elapsed_ms"] >= 0


def test_batch_release_sends_item_to_oracle(monkeypatch):
    calls, result = run_batch(
        monkeypatch,
        "release",
        [make_entry("item-1", procedure_id=None, released_quantity=3)],
    )

    assert calls == [("release", "item-1", None)]
    assert result["success"] is True


def test_batch_undo_gloss_orders_parent_before_participant(monkeypatch):
    calls, result = run_batch(
        monkeypatch,
        "undo_gloss",
        [
            make_entry("participant", participant_id=7652),
            make_entry("parent"),
        ],
    )

    assert calls == [("undo_gloss", "parent", None), ("undo_gloss", "participant", 7652)]
    assert result["transaction_id"] == 2080
    assert result["success"] is True


def test_batch_undo_release_sends_item_to_oracle(monkeypatch):
    calls, result = run_batch(
        monkeypatch,
        "undo_release",
        [make_entry("item-1", procedure_id=None, billed_quantity=4)],
    )

    assert calls == [("undo_release", "item-1", None)]
    assert result["success"] is True


def test_glosa_batch_does_not_gloss_parent_when_participant_fails(monkeypatch):
    calls = []

    def fail_participant(_connection, *, item, **_kwargs):
        if item.procedure_participant_id:
            raise ValueError("Participante inválido.")
        calls.append("parent-gloss")
        return {"transaction_id": 2077}

    monkeypatch.setattr(batch, "execute_billing_item_entry", fail_participant)
    monkeypatch.setattr(
        batch,
        "get_billing_item_batch_phases",
        lambda _connection, _operation, items: {
            1: [item.client_id for item in items if item.procedure_participant_id],
            2: [item.client_id for item in items if not item.procedure_participant_id],
        },
    )
    monkeypatch.setattr(
        batch,
        "get_billing_item_batch_blocked_items",
        lambda _connection, _operation, items, failed_participants, _failed_parents: {
            item.client_id: "O procedimento não foi decidido porque a decisão de um participante falhou."
            for item in items
            if item.procedure_participant_id is None
            and item.procedure_account_id in failed_participants
        },
    )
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
