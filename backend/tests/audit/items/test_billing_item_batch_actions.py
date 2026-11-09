from app.schemas.audit.billing_item_glosa import (
    BillingItemBatchEntry,
    BillingItemBatchPayload,
)
from app.services.audit.items import billing_item_batch_actions as actions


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


def test_forwards_batch_decision_and_item_context_to_oracle(monkeypatch):
    calls = []
    monkeypatch.setattr(
        actions,
        "execute_billing_item_batch_decision",
        lambda connection, **kwargs: calls.append((connection, kwargs)) or 866,
    )
    item = make_item(procedure_participant_id=7652, work_item_id=10)
    payload = BillingItemBatchPayload(
        operation="undo_gloss",
        motive_id=18,
        notes="  Nota  ",
        items=[item],
    )
    connection = FakeConnection()

    result = actions.execute_billing_item_entry(
        connection,
        audit_number=3702,
        transaction_id=865,
        payload=payload,
        item=item,
        establishment=1,
        responsible_group=62,
        username="t3590",
    )

    assert result == {"transaction_id": 866}
    assert calls == [
        (
            connection,
            {
                "operation": "undo_gloss",
                "audit_number": 3702,
                "transaction_id": 865,
                "account_number": 5546,
                "procedure_account_id": 36975,
                "material_account_id": None,
                "procedure_participant_id": 7652,
                "work_item_id": 10,
                "motive_id": 18,
                "billed_quantity": 5,
                "discounted_quantity": 2,
                "released_quantity": 3,
                "notes": "Nota",
                "tiss_motive_id": None,
                "establishment": 1,
                "group_sequence": 62,
                "username": "t3590",
            },
        )
    ]


def test_oracle_adapter_receives_null_glosa_for_participant_without_python_rules(
    monkeypatch,
):
    calls = []
    monkeypatch.setattr(
        actions,
        "execute_billing_item_batch_decision",
        lambda _connection, **kwargs: calls.append(kwargs) or 865,
    )
    participant = make_item(
        procedure_participant_id=7652,
        billed_quantity=1,
        discounted_quantity=None,
        work_item_id=10,
    )
    payload = BillingItemBatchPayload(
        operation="gloss",
        motive_id=18,
        tiss_motive_id=1707,
        items=[participant],
    )

    actions.execute_billing_item_entry(
        FakeConnection(),
        audit_number=3702,
        transaction_id=865,
        payload=payload,
        item=participant,
        establishment=1,
        responsible_group=62,
        username="t3590",
    )

    assert calls[0]["discounted_quantity"] is None
    assert calls[0]["procedure_participant_id"] == 7652
    assert calls[0]["tiss_motive_id"] == 1707
