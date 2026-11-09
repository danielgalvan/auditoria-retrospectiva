import pytest

from app.routers.audit.items import billing_item_checks as billing_items_router
from app.services.audit.items.billing_item_checks import BillingItemChecklistError
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client, as_managed_connection



AUDIT_NUMBER = 9885
TRANSACTION_ID = 2077
SESSION = {"audit_billing_transaction_ids": {str(AUDIT_NUMBER): TRANSACTION_ID}}
CHECKED_ITEMS = [
    {"itemType": "P", "sourceId": "42", "checked": True},
    {"itemType": "M", "sourceId": "84", "checked": False},
]


class ChecklistConnection(FakeConnection):
    def __init__(self):
        super().__init__()
        self.rollbacks = 0

    def rollback(self):
        self.rollbacks += 1


def _prepare_router(monkeypatch, connection, *, editability=None, items=None):
    monkeypatch.setattr(
        billing_items_router, "managed_user_connection", as_managed_connection(lambda *_args: connection)
    )
    monkeypatch.setattr(
        billing_items_router,
        "get_audit_editability",
        lambda *_args: editability
        or {
            "readOnly": False,
            "auditGroupSequence": 1,
            "responsibleUsername": "t3076",
            "isResponsible": True,
        },
    )
    monkeypatch.setattr(
        billing_items_router,
        "get_billing_item_checks",
        lambda *_args: items if items is not None else CHECKED_ITEMS,
    )
    monkeypatch.setattr(
        billing_items_router,
        "record_audit_event",
        lambda *_args, **_kwargs: None,
    )


def test_get_item_checks_returns_status_and_counts(monkeypatch):
    connection = ChecklistConnection()
    _prepare_router(monkeypatch, connection)

    with authenticated_client(**SESSION) as client:
        response = client.get(
            f"/audits/{AUDIT_NUMBER}/billing-item-checks?connection=OPS_Projetos"
            f"&transaction_id={TRANSACTION_ID}"
        )

    assert response.status_code == 200
    assert response.json() == {
        "transactionId": TRANSACTION_ID,
        "items": CHECKED_ITEMS,
        "totalCount": 2,
        "checkedCount": 1,
        "complete": False,
    }
    assert connection.closed is True


def test_item_check_routes_reject_transactions_outside_the_session(monkeypatch):
    monkeypatch.setattr(
        billing_items_router,
        "managed_user_connection",
        as_managed_connection(lambda *_args: pytest.fail("Não deve abrir conexão para transação inválida")),
    )

    with authenticated_client(audit_billing_transaction_ids={str(AUDIT_NUMBER): 999}) as client:
        response = client.get(
            f"/audits/{AUDIT_NUMBER}/billing-item-checks?connection=OPS_Projetos"
            f"&transaction_id={TRANSACTION_ID}"
        )

    assert response.status_code == 409


def test_update_single_item_check_requires_the_responsible_auditor(monkeypatch):
    connection = ChecklistConnection()
    _prepare_router(
        monkeypatch,
        connection,
        editability={
            "readOnly": False,
            "auditGroupSequence": 1,
            "responsibleUsername": "other-user",
            "isResponsible": False,
        },
    )
    monkeypatch.setattr(
        billing_items_router,
        "set_billing_item_check",
        lambda *_args: pytest.fail("Não deve marcar para outro auditor"),
    )

    with authenticated_client(**SESSION) as client:
        response = client.put(
            f"/audits/{AUDIT_NUMBER}/billing-item-checks?connection=OPS_Projetos"
            f"&transaction_id={TRANSACTION_ID}",
            json={"item_type": "P", "source_id": 42, "checked": True},
        )

    assert response.status_code == 403
    assert connection.closed is True


def test_update_single_item_check_persists_records_event_and_returns_status(monkeypatch):
    connection = ChecklistConnection()
    _prepare_router(monkeypatch, connection)
    updates = []
    events = []
    monkeypatch.setattr(
        billing_items_router,
        "set_billing_item_check",
        lambda *args: updates.append(args),
    )
    monkeypatch.setattr(
        billing_items_router,
        "record_audit_event",
        lambda *args, **kwargs: events.append((args, kwargs)),
    )

    with authenticated_client(**SESSION) as client:
        response = client.put(
            f"/audits/{AUDIT_NUMBER}/billing-item-checks?connection=OPS_Projetos"
            f"&transaction_id={TRANSACTION_ID}",
            json={"item_type": "P", "source_id": 42, "checked": True},
        )

    assert response.status_code == 200
    assert response.json()["checkedCount"] == 1
    assert updates == [(connection, AUDIT_NUMBER, TRANSACTION_ID, "P", 42, True, "t3076")]
    assert events[0][1]["action"] == "billing_item_checked"
    assert connection.closed is True


def test_update_single_item_check_maps_package_errors(monkeypatch):
    connection = ChecklistConnection()
    _prepare_router(monkeypatch, connection)
    monkeypatch.setattr(
        billing_items_router,
        "set_billing_item_check",
        lambda *_args: (_ for _ in ()).throw(BillingItemChecklistError("Item inválido")),
    )

    with authenticated_client(**SESSION) as client:
        response = client.put(
            f"/audits/{AUDIT_NUMBER}/billing-item-checks?connection=OPS_Projetos"
            f"&transaction_id={TRANSACTION_ID}",
            json={"item_type": "P", "source_id": 42, "checked": False},
        )

    assert response.status_code == 409
    assert response.json()["detail"] == "Item inválido"
    assert connection.closed is True


def test_update_all_item_checks_persists_bulk_action_and_returns_completion(monkeypatch):
    connection = ChecklistConnection()
    checked_items = [
        {"itemType": "P", "sourceId": "42", "checked": True},
        {"itemType": "M", "sourceId": "84", "checked": True},
    ]
    _prepare_router(monkeypatch, connection, items=checked_items)
    updates = []
    events = []
    monkeypatch.setattr(
        billing_items_router,
        "set_all_billing_item_checks",
        lambda *args: updates.append(args),
    )
    monkeypatch.setattr(
        billing_items_router,
        "record_audit_event",
        lambda *args, **kwargs: events.append((args, kwargs)),
    )

    with authenticated_client(**SESSION) as client:
        response = client.put(
            f"/audits/{AUDIT_NUMBER}/billing-item-checks/all?connection=OPS_Projetos"
            f"&transaction_id={TRANSACTION_ID}",
            json={"checked": True},
        )

    assert response.status_code == 200
    assert response.json()["checkedCount"] == 2
    assert response.json()["complete"] is True
    assert updates == [(connection, AUDIT_NUMBER, TRANSACTION_ID, True, "t3076")]
    assert events[0][1]["action"] == "billing_items_checked_all"
    assert connection.closed is True


def test_update_all_item_checks_rolls_back_unexpected_errors(monkeypatch):
    connection = ChecklistConnection()
    _prepare_router(monkeypatch, connection)
    monkeypatch.setattr(
        billing_items_router,
        "set_all_billing_item_checks",
        lambda *_args: (_ for _ in ()).throw(RuntimeError("database down")),
    )

    with authenticated_client(**SESSION) as client:
        response = client.put(
            f"/audits/{AUDIT_NUMBER}/billing-item-checks/all?connection=OPS_Projetos"
            f"&transaction_id={TRANSACTION_ID}",
            json={"checked": False},
        )

    assert response.status_code == 502
    assert response.json()["detail"] == (
        "Não foi possível atualizar a conferência dos itens. "
        "Atualize a análise e tente novamente."
    )
    assert connection.rollbacks == 1
    assert connection.closed is True
