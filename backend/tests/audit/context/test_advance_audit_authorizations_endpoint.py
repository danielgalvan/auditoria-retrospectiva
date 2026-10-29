from contextlib import contextmanager

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.routers.audit.items import audit_authorizations as router
from app.security.session import require_authenticated_connection
from tests.audit_endpoint_helpers import FakeConnection, as_managed_connection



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
        self.commits = 0
        self.rollbacks = 0

    def commit(self):
        self.commits += 1

    def rollback(self):
        self.rollbacks += 1


def patch_authorization_context(monkeypatch, connection, beneficiary=None):
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(router, "ensure_audit_route_editable", lambda *_: None)
    monkeypatch.setattr(router, "get_beneficiary_data", lambda *_: beneficiary)
    monkeypatch.setattr(router, "record_audit_event", lambda *_args, **_kwargs: None)


def test_get_advance_guides_uses_the_current_analysis_transaction(monkeypatch):
    connection = TransactionConnection()
    patch_authorization_context(monkeypatch, connection)
    received = []
    monkeypatch.setattr(
        router,
        "get_advance_audit_guides",
        lambda *args: (
            received.append(args) or {"guides": [], "items": [], "occurrences": []}
        ),
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/3702/advance-guides?connection=OPS_Projetos&nr_id_transacao=2077"
        )

    assert response.status_code == 200
    assert response.json() == {"guides": [], "items": [], "occurrences": []}
    assert received == [(connection, 3702, 2077)]
    assert connection.closed


def test_save_item_decision_resolves_beneficiary_and_calls_native_flow(monkeypatch):
    connection = TransactionConnection()
    patch_authorization_context(monkeypatch, connection, {"codBeneficiario": 2708746})
    received = []
    monkeypatch.setattr(
        router,
        "save_advance_audit_item_decision",
        lambda *args, **kwargs: received.append((args, kwargs)),
    )

    with authenticated_client() as client:
        response = client.post(
            "/audits/3702/advance-guides/items/decision?connection=OPS_Projetos&transaction_id=2077",
            json={
                "guide_sequence": 291,
                "item_sequence": 45,
                "item_type": "MATERIAL",
                "authorized_quantity": "1.25",
                "notes": "Liberado parcialmente",
            },
        )

    assert response.status_code == 200
    assert response.json() == {"success": True}
    assert received[0][1] == {
        "beneficiary_id": 2708746,
        "guide_sequence": 291,
        "item_sequence": 45,
        "item_type": "MATERIAL",
        "authorized_quantity": 1.25,
        "notes": "Liberado parcialmente",
        "username": "t3076",
    }
    assert connection.closed


def test_undo_item_decision_calls_service_and_records_success(monkeypatch):
    connection = TransactionConnection()
    patch_authorization_context(monkeypatch, connection, {"codBeneficiario": 2708746})
    received = []
    monkeypatch.setattr(
        router,
        "undo_advance_audit_item_decision",
        lambda *args, **kwargs: received.append(kwargs),
    )

    with authenticated_client() as client:
        response = client.post(
            "/audits/3702/advance-guides/items/undo-decision?connection=OPS_Projetos&transaction_id=2077",
            json={
                "guide_sequence": 291,
                "item_sequence": 45,
                "item_type": "PROCEDIMENTO",
            },
        )

    assert response.status_code == 200
    assert received[0]["beneficiary_id"] == 2708746
    assert received[0]["username"] == "t3076"
    assert connection.closed


def test_decision_routes_return_404_when_the_analysis_has_no_beneficiary(monkeypatch):
    connection = TransactionConnection()
    patch_authorization_context(monkeypatch, connection, None)
    with authenticated_client() as client:
        response = client.post(
            "/audits/3702/advance-guides/items/decision?connection=OPS_Projetos&transaction_id=2077",
            json={
                "guide_sequence": 291,
                "item_sequence": 45,
                "item_type": "MATERIAL",
                "authorized_quantity": 1,
                "notes": "Justificativa",
            },
        )

    assert response.status_code == 404
    assert connection.closed


def test_undo_decision_returns_404_when_the_analysis_has_no_beneficiary(monkeypatch):
    connection = TransactionConnection()
    patch_authorization_context(monkeypatch, connection, None)

    with authenticated_client() as client:
        response = client.post(
            "/audits/3702/advance-guides/items/undo-decision?connection=OPS_Projetos&transaction_id=2077",
            json={"guide_sequence": 291, "item_sequence": 45, "item_type": "MATERIAL"},
        )

    assert response.status_code == 404
    assert connection.closed


def test_decision_route_maps_service_validation_and_oracle_failures(monkeypatch):
    connection = TransactionConnection()
    patch_authorization_context(monkeypatch, connection, {"codBeneficiario": 2708746})
    monkeypatch.setattr(
        router,
        "save_advance_audit_item_decision",
        lambda *_args, **_kwargs: (_ for _ in ()).throw(
            ValueError("Quantidade inválida.")
        ),
    )
    payload = {
        "guide_sequence": 291,
        "item_sequence": 45,
        "item_type": "MATERIAL",
        "authorized_quantity": 1,
        "notes": "Justificativa",
    }
    with authenticated_client() as client:
        validation = client.post(
            "/audits/3702/advance-guides/items/decision?connection=OPS_Projetos&transaction_id=2077",
            json=payload,
        )
    assert validation.status_code == 422

    connection = TransactionConnection()
    patch_authorization_context(monkeypatch, connection, {"codBeneficiario": 2708746})
    monkeypatch.setattr(
        router,
        "save_advance_audit_item_decision",
        lambda *_args, **_kwargs: (_ for _ in ()).throw(
            RuntimeError("Tasy indisponível")
        ),
    )
    with authenticated_client() as client:
        failure = client.post(
            "/audits/3702/advance-guides/items/decision?connection=OPS_Projetos&transaction_id=2077",
            json=payload,
        )
    assert failure.status_code == 502
    assert "Tasy indisponível" in failure.json()["detail"]
    assert connection.rollbacks == 1
    assert connection.closed


def test_occurrence_status_requires_a_group_and_commits_a_successful_update(
    monkeypatch,
):
    connection = TransactionConnection()
    patch_authorization_context(monkeypatch, connection, {"codBeneficiario": 2708746})
    monkeypatch.setattr(
        router, "get_audit_editability", lambda *_: {"responsibleGroup": 62}
    )
    received = []
    monkeypatch.setattr(
        router,
        "update_advance_audit_occurrence_status",
        lambda *args, **kwargs: received.append(kwargs),
    )

    with authenticated_client() as client:
        response = client.post(
            "/audits/3702/advance-guides/items/occurrence-status?connection=OPS_Projetos&transaction_id=2077",
            json={
                "guide_sequence": 291,
                "item_sequence": 45,
                "item_type": "PROCEDIMENTO",
                "occurrence_sequence": 1707,
                "occurrence_type": "G",
                "active": False,
            },
        )

    assert response.status_code == 200
    assert received[0]["group_sequence"] == 62
    assert received[0]["active"] is False
    assert connection.commits == 1
    assert connection.closed


def test_occurrence_status_rejects_missing_group_and_rolls_back_service_errors(
    monkeypatch,
):
    connection = TransactionConnection()
    patch_authorization_context(monkeypatch, connection, {"codBeneficiario": 2708746})
    monkeypatch.setattr(router, "get_audit_editability", lambda *_: {})
    payload = {
        "guide_sequence": 291,
        "item_sequence": 45,
        "item_type": "PROCEDIMENTO",
        "occurrence_sequence": 1707,
        "occurrence_type": "G",
        "active": True,
    }
    with authenticated_client() as client:
        missing_group = client.post(
            "/audits/3702/advance-guides/items/occurrence-status?connection=OPS_Projetos&transaction_id=2077",
            json=payload,
        )
    assert missing_group.status_code == 403

    connection = TransactionConnection()
    patch_authorization_context(monkeypatch, connection, {"codBeneficiario": 2708746})
    monkeypatch.setattr(
        router, "get_audit_editability", lambda *_: {"responsibleGroup": 62}
    )
    monkeypatch.setattr(
        router,
        "update_advance_audit_occurrence_status",
        lambda *_args, **_kwargs: (_ for _ in ()).throw(
            ValueError("Ocorrência inválida.")
        ),
    )
    with authenticated_client() as client:
        failed = client.post(
            "/audits/3702/advance-guides/items/occurrence-status?connection=OPS_Projetos&transaction_id=2077",
            json=payload,
        )
    assert failed.status_code == 422
    assert connection.rollbacks == 1
    assert connection.closed


def test_undo_decision_and_occurrence_status_map_service_and_oracle_failures(
    monkeypatch,
):
    connection = TransactionConnection()
    patch_authorization_context(monkeypatch, connection, {"codBeneficiario": 2708746})
    monkeypatch.setattr(
        router,
        "undo_advance_audit_item_decision",
        lambda *_args, **_kwargs: (_ for _ in ()).throw(ValueError("Decisão ausente.")),
    )
    with authenticated_client() as client:
        invalid_undo = client.post(
            "/audits/3702/advance-guides/items/undo-decision?connection=OPS_Projetos&transaction_id=2077",
            json={"guide_sequence": 291, "item_sequence": 45, "item_type": "MATERIAL"},
        )
    assert invalid_undo.status_code == 422
    assert invalid_undo.json()["detail"] == "Decisão ausente."
    assert connection.closed

    connection = TransactionConnection()
    patch_authorization_context(monkeypatch, connection, {"codBeneficiario": 2708746})
    monkeypatch.setattr(
        router, "get_audit_editability", lambda *_: {"responsibleGroup": 62}
    )
    monkeypatch.setattr(
        router,
        "update_advance_audit_occurrence_status",
        lambda *_args, **_kwargs: (_ for _ in ()).throw(
            RuntimeError("Tasy indisponível")
        ),
    )
    with authenticated_client() as client:
        failure = client.post(
            "/audits/3702/advance-guides/items/occurrence-status?connection=OPS_Projetos&transaction_id=2077",
            json={
                "guide_sequence": 291,
                "item_sequence": 45,
                "item_type": "PROCEDIMENTO",
                "occurrence_sequence": 1707,
                "occurrence_type": "G",
                "active": True,
            },
        )
    assert failure.status_code == 502
    assert connection.rollbacks == 1
    assert connection.closed


def test_advance_decisions_reject_a_transaction_not_current_in_the_session():
    with authenticated_client() as client:
        response = client.post(
            "/audits/3702/advance-guides/items/undo-decision?connection=OPS_Projetos&transaction_id=9999",
            json={
                "guide_sequence": 291,
                "item_sequence": 45,
                "item_type": "MATERIAL",
            },
        )

    assert response.status_code == 409
