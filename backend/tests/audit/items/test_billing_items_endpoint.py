import pytest

from app.routers.audit.items import billing_items_queries as billing_items_router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client, as_managed_connection



def test_billing_items_returns_409_when_analysis_is_only_temporary(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        billing_items_router, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        billing_items_router, "has_billing_items_source", lambda *_: False
    )
    monkeypatch.setattr(
        billing_items_router,
        "activate_billing_items",
        lambda *_: pytest.fail(
            "A procedure não deve ser chamada para análise temporária"
        ),
    )
    monkeypatch.setattr(
        billing_items_router, "schedule_endpoint_metric", lambda *_args, **_kwargs: None
    )

    with authenticated_client() as client:
        response = client.get("/audits/9817/billing-items?connection=OPS_Projetos")

    assert response.status_code == 409


def test_billing_items_loads_details_only_when_requested(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        billing_items_router, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        billing_items_router, "has_billing_items_source", lambda *_: True
    )
    monkeypatch.setattr(
        billing_items_router,
        "activate_billing_items",
        lambda *_: pytest.fail("A transação existente deve ser reutilizada"),
    )
    monkeypatch.setattr(
        billing_items_router, "get_billing_items", lambda *_: [{"number": "12510"}]
    )
    monkeypatch.setattr(
        billing_items_router, "get_billing_general_items", lambda *_: [{"id": "1"}]
    )
    monkeypatch.setattr(
        billing_items_router,
        "get_billing_header_data",
        lambda *_: {"billingType": "Total"},
    )
    monkeypatch.setattr(
        billing_items_router, "schedule_endpoint_metric", lambda *_args, **_kwargs: None
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/9817/billing-items?connection=OPS_Projetos"
            "&include_general_items=true&transaction_id=2077"
        )

    assert response.status_code == 200
    assert response.json()["generalItems"] == [{"id": "1"}]
    assert response.json()["header"] == {"billingType": "Total"}


def test_billing_items_rejects_a_transaction_from_another_session(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        billing_items_router, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        billing_items_router, "has_billing_items_source", lambda *_: True
    )
    monkeypatch.setattr(
        billing_items_router, "schedule_endpoint_metric", lambda *_args, **_kwargs: None
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/9817/billing-items?connection=OPS_Projetos&transaction_id=2078"
        )

    assert response.status_code == 409
    assert "não pertence à sessão" in response.json()["detail"]
