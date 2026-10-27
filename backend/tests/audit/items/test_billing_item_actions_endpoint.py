from contextlib import contextmanager

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.routers.audit.items import billing_items as router
from app.security.session import require_authenticated_connection
from tests.audit_endpoint_helpers import FakeConnection


@contextmanager
def authenticated_client(**session_overrides):
    session = {
        "connection": "OPS_Projetos",
        "username": "t3076",
        "audit_search_transaction_id": 2406,
        "audit_billing_transaction_id": 2077,
        **session_overrides,
    }
    test_app = FastAPI()
    test_app.include_router(router.router)
    test_app.dependency_overrides[require_authenticated_connection] = lambda: session
    with TestClient(test_app) as client:
        yield client


class TransactionConnection(FakeConnection):
    def __init__(self):
        super().__init__()
        self.rollbacks = 0

    def rollback(self):
        self.rollbacks += 1


def patch_edit_context(monkeypatch, connection):
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(router, "ensure_audit_route_editable", lambda *_: None)
    monkeypatch.setattr(
        router, "get_audit_editability", lambda *_: {"responsibleGroup": 62}
    )
    monkeypatch.setattr(router, "record_audit_event", lambda *_args, **_kwargs: None)


def test_access_route_catalog_returns_items_and_closes_connection(monkeypatch):
    connection = TransactionConnection()
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "get_billing_item_access_routes",
        lambda _: [{"code": "M", "description": "Múltipla"}],
    )

    with authenticated_client() as client:
        response = client.get("/audits/3702/billing-items/access-routes?connection=OPS")

    assert response.status_code == 200
    assert response.json() == {"items": [{"code": "M", "description": "Múltipla"}]}
    assert connection.closed


def test_get_billing_items_reuses_active_transaction_and_includes_general_items(
    monkeypatch,
):
    connection = TransactionConnection()
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(router, "has_billing_items_source", lambda *_: True)
    monkeypatch.setattr(router, "get_billing_items", lambda *_: [{"id": "item-1"}])
    monkeypatch.setattr(
        router, "get_billing_general_items", lambda *_: [{"id": "general-1"}]
    )
    monkeypatch.setattr(
        router,
        "get_billing_header_data",
        lambda *_: {"admissionType": "Clínica", "billingType": "Total"},
    )
    metrics = []
    monkeypatch.setattr(
        router,
        "schedule_endpoint_metric",
        lambda *args, **kwargs: metrics.append((args, kwargs)),
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/3702/billing-items?connection=OPS_Projetos&transaction_id=2077&include_general_items=true"
        )

    assert response.status_code == 200
    assert response.json() == {
        "transactionId": 2077,
        "items": [{"id": "item-1"}],
        "generalItems": [{"id": "general-1"}],
        "includesGeneralItems": True,
        "header": {"admissionType": "Clínica", "billingType": "Total"},
    }
    assert metrics[0][1]["result_count"] == 2
    assert connection.closed


def test_get_billing_items_rejects_missing_source_and_wrong_transaction(monkeypatch):
    connection = TransactionConnection()
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(router, "has_billing_items_source", lambda *_: False)
    monkeypatch.setattr(
        router, "schedule_endpoint_metric", lambda *args, **kwargs: None
    )

    with authenticated_client() as client:
        missing = client.get(
            "/audits/3702/billing-items?connection=OPS_Projetos&transaction_id=2077"
        )

    assert missing.status_code == 409
    assert "análise ainda não foi persistida" in missing.json()["detail"]
    assert connection.closed

    connection = TransactionConnection()
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(router, "has_billing_items_source", lambda *_: True)
    with authenticated_client() as client:
        mismatch = client.get(
            "/audits/3702/billing-items?connection=OPS_Projetos&transaction_id=1"
        )

    assert mismatch.status_code == 409
    assert connection.closed


def test_add_tiss_glosa_activates_item_occurrences_and_returns_them(monkeypatch):
    connection = TransactionConnection()
    patch_edit_context(monkeypatch, connection)
    calls = []
    monkeypatch.setattr(
        router,
        "add_tiss_glosa_to_billing_item",
        lambda *args, **kwargs: calls.append(("add", args, kwargs)),
    )
    monkeypatch.setattr(
        router,
        "activate_audit_occurrences",
        lambda *args: calls.append(("activate", args)),
    )
    monkeypatch.setattr(router, "get_audit_occurrences", lambda *_: [{"code": "1602"}])

    with authenticated_client() as client:
        response = client.post(
            "/audits/3702/billing-items/tiss-glosas?connection=OPS_Projetos&transaction_id=2077",
            json={
                "account_number": 5546,
                "material_account_id": 36975,
                "tiss_motive_id": 1707,
            },
        )

    assert response.status_code == 200
    assert response.json() == {"success": True, "occurrences": [{"code": "1602"}]}
    assert calls[0][2] == {
        "audit_number": 3702,
        "transaction_id": 2077,
        "account_number": 5546,
        "procedure_account_id": None,
        "material_account_id": 36975,
        "procedure_participant_id": None,
        "tiss_motive_id": 1707,
        "group_sequence": 62,
        "username": "t3076",
    }
    assert calls[1][0] == "activate"
    assert connection.closed


def test_add_tiss_glosa_maps_validation_and_oracle_errors(monkeypatch):
    connection = TransactionConnection()
    patch_edit_context(monkeypatch, connection)
    monkeypatch.setattr(
        router,
        "add_tiss_glosa_to_billing_item",
        lambda *_args, **_kwargs: (_ for _ in ()).throw(ValueError("Motivo inativo.")),
    )
    payload = {
        "account_number": 5546,
        "material_account_id": 36975,
        "tiss_motive_id": 1707,
    }
    with authenticated_client() as client:
        validation = client.post(
            "/audits/3702/billing-items/tiss-glosas?connection=OPS_Projetos&transaction_id=2077",
            json=payload,
        )
    assert validation.status_code == 422
    assert connection.closed

    connection = TransactionConnection()
    patch_edit_context(monkeypatch, connection)
    monkeypatch.setattr(
        router,
        "add_tiss_glosa_to_billing_item",
        lambda *_args, **_kwargs: (_ for _ in ()).throw(
            RuntimeError("Tasy indisponível")
        ),
    )
    with authenticated_client() as client:
        failure = client.post(
            "/audits/3702/billing-items/tiss-glosas?connection=OPS_Projetos&transaction_id=2077",
            json=payload,
        )
    assert failure.status_code == 502
    assert connection.rollbacks == 1
    assert connection.closed


def test_gloss_and_release_routes_forward_clean_notes_and_quantities(monkeypatch):
    connection = TransactionConnection()
    patch_edit_context(monkeypatch, connection)
    gloss_calls = []
    release_calls = []
    monkeypatch.setattr(
        router, "gloss_billing_item", lambda *args, **kwargs: gloss_calls.append(kwargs)
    )
    monkeypatch.setattr(
        router,
        "release_billing_item",
        lambda *args, **kwargs: release_calls.append(kwargs),
    )

    with authenticated_client() as client:
        gloss_response = client.post(
            "/audits/3702/billing-items/gloss?connection=OPS_Projetos&transaction_id=2077",
            json={
                "account_number": 5546,
                "procedure_account_id": 36975,
                "motive_id": 1602,
                "discounted_quantity": 2,
                "notes": "  Revisado  ",
            },
        )
        release_response = client.post(
            "/audits/3702/billing-items/release?connection=OPS_Projetos&transaction_id=2077",
            json={
                "account_number": 5546,
                "material_account_id": 36975,
                "motive_id": 2001,
                "released_quantity": 1,
                "notes": "  Liberado  ",
            },
        )

    assert gloss_response.status_code == release_response.status_code == 200
    assert gloss_calls[0]["notes"] == "Revisado"
    assert gloss_calls[0]["discounted_quantity"] == 2
    assert gloss_calls[0]["group_sequence"] == 62
    assert release_calls[0]["notes"] == "Liberado"
    assert release_calls[0]["released_quantity"] == 1
    assert release_calls[0]["material_account_id"] == 36975
    assert connection.closed


def test_access_route_updates_the_item_and_records_the_result(monkeypatch):
    connection = TransactionConnection()
    patch_edit_context(monkeypatch, connection)
    received = []
    monkeypatch.setattr(
        router,
        "update_billing_item_access_route",
        lambda *args, **kwargs: received.append(kwargs),
    )

    with authenticated_client() as client:
        response = client.put(
            "/audits/3702/billing-items/access-route?connection=OPS_Projetos&transaction_id=2077",
            json={
                "account_number": 5546,
                "procedure_account_id": 36975,
                "access_route_code": "M",
            },
        )

    assert response.status_code == 200
    assert received[0] == {
        "audit_number": 3702,
        "transaction_id": 2077,
        "account_number": 5546,
        "procedure_account_id": 36975,
        "group_sequence": 62,
        "establishment": 1,
        "access_route_code": "M",
        "username": "t3076",
    }
    assert connection.closed


def test_actions_reject_another_transaction_before_opening_database(monkeypatch):
    monkeypatch.setattr(
        router,
        "get_user_connection",
        lambda *_: (_ for _ in ()).throw(AssertionError("Não deve conectar")),
    )

    with authenticated_client() as client:
        response = client.post(
            "/audits/3702/billing-items/gloss?connection=OPS_Projetos&transaction_id=9999",
            json={
                "account_number": 5546,
                "procedure_account_id": 36975,
                "motive_id": 1602,
                "discounted_quantity": 1,
            },
        )

    assert response.status_code == 409


def test_gloss_route_maps_validation_and_unexpected_errors(monkeypatch):
    connection = TransactionConnection()
    patch_edit_context(monkeypatch, connection)
    monkeypatch.setattr(
        router,
        "gloss_billing_item",
        lambda *_args, **_kwargs: (_ for _ in ()).throw(
            ValueError("Quantidade inválida.")
        ),
    )

    with authenticated_client() as client:
        validation = client.post(
            "/audits/3702/billing-items/gloss?connection=OPS_Projetos&transaction_id=2077",
            json={
                "account_number": 5546,
                "procedure_account_id": 36975,
                "motive_id": 1602,
                "discounted_quantity": 1,
            },
        )
    assert validation.status_code == 422
    assert connection.rollbacks == 0

    connection = TransactionConnection()
    patch_edit_context(monkeypatch, connection)
    monkeypatch.setattr(
        router,
        "gloss_billing_item",
        lambda *_args, **_kwargs: (_ for _ in ()).throw(
            RuntimeError("Oracle indisponível")
        ),
    )
    with authenticated_client() as client:
        failure = client.post(
            "/audits/3702/billing-items/gloss?connection=OPS_Projetos&transaction_id=2077",
            json={
                "account_number": 5546,
                "procedure_account_id": 36975,
                "motive_id": 1602,
                "discounted_quantity": 1,
            },
        )
    assert failure.status_code == 502
    assert "Oracle indisponível" in failure.json()["detail"]
    assert connection.rollbacks == 1
    assert connection.closed


def test_release_and_access_route_map_service_errors_and_roll_back(monkeypatch):
    payload = {
        "account_number": 5546,
        "material_account_id": 36975,
        "motive_id": 2001,
        "released_quantity": 1,
    }
    connection = TransactionConnection()
    patch_edit_context(monkeypatch, connection)
    monkeypatch.setattr(
        router,
        "release_billing_item",
        lambda *_args, **_kwargs: (_ for _ in ()).throw(RuntimeError("Falha Tasy")),
    )
    with authenticated_client() as client:
        release = client.post(
            "/audits/3702/billing-items/release?connection=OPS_Projetos&transaction_id=2077",
            json=payload,
        )
    assert release.status_code == 502
    assert connection.rollbacks == 1
    assert connection.closed

    connection = TransactionConnection()
    patch_edit_context(monkeypatch, connection)
    monkeypatch.setattr(
        router,
        "update_billing_item_access_route",
        lambda *_args, **_kwargs: (_ for _ in ()).throw(ValueError("Via inválida.")),
    )
    with authenticated_client() as client:
        access_route = client.put(
            "/audits/3702/billing-items/access-route?connection=OPS_Projetos&transaction_id=2077",
            json={
                "account_number": 5546,
                "procedure_account_id": 36975,
                "access_route_code": "M",
            },
        )
    assert access_route.status_code == 422
    assert access_route.json()["detail"] == "Via inválida."
    assert connection.closed
