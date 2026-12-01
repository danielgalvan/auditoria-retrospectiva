from contextlib import contextmanager

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.routers.audit.items import billing_items as router
from app.routers.audit.items import billing_items_queries as query_router
from app.routers.audit.items import billing_item_batch_routes as batch_router
from app.routers.audit.items import billing_item_access_route_routes as access_route_router
from app.routers.audit.items import billing_item_decision_routes as decision_router
from app.routers.audit.items import billing_item_decision_route_helpers as decision_helpers
from app.routers.audit.items import billing_item_participant_routes as participant_router
from app.security.auditor_roles import require_audit_edit_access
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
    test_app.dependency_overrides[require_audit_edit_access] = lambda: session
    with TestClient(test_app) as client:
        yield client


class TransactionConnection(FakeConnection):
    def __init__(self):
        super().__init__()
        self.rollbacks = 0

    def rollback(self):
        self.rollbacks += 1


def patch_edit_context(monkeypatch, connection):
    for module in (decision_router, access_route_router, participant_router):
        monkeypatch.setattr(
            module,
            "managed_user_connection",
            as_managed_connection(lambda *_: connection),
        )
    monkeypatch.setattr(batch_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        batch_router, "ensure_audit_route_editable", lambda *_a, **_k: None
    )
    monkeypatch.setattr(
        batch_router, "get_audit_editability", lambda *_: {"responsibleGroup": 62}
    )
    monkeypatch.setattr(batch_router, "record_audit_event", lambda *_a, **_k: None)
    monkeypatch.setattr(
        decision_helpers, "ensure_audit_route_editable", lambda *_a, **_k: None
    )
    monkeypatch.setattr(
        decision_helpers, "get_audit_editability", lambda *_: {"responsibleGroup": 62}
    )
    monkeypatch.setattr(
        decision_helpers, "record_audit_event", lambda *_a, **_k: None
    )


def test_access_route_catalog_returns_items_and_closes_connection(monkeypatch):
    connection = TransactionConnection()
    monkeypatch.setattr(query_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        query_router,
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
    monkeypatch.setattr(query_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(query_router, "has_billing_items_source", lambda *_: True)
    monkeypatch.setattr(query_router, "get_billing_items", lambda *_: [{"id": "item-1"}])
    monkeypatch.setattr(
        query_router, "get_billing_general_items", lambda *_: [{"id": "general-1"}]
    )
    monkeypatch.setattr(
        query_router,
        "get_billing_header_data",
        lambda *_: {"admissionType": "Clínica", "billingType": "Total"},
    )
    metrics = []
    monkeypatch.setattr(
        query_router,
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
    monkeypatch.setattr(query_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(query_router, "has_billing_items_source", lambda *_: False)
    monkeypatch.setattr(
        query_router, "schedule_endpoint_metric", lambda *args, **kwargs: None
    )

    with authenticated_client() as client:
        missing = client.get(
            "/audits/3702/billing-items?connection=OPS_Projetos&transaction_id=2077"
        )

    assert missing.status_code == 409
    assert "análise ainda não foi persistida" in missing.json()["detail"]
    assert connection.closed

    connection = TransactionConnection()
    monkeypatch.setattr(query_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(query_router, "has_billing_items_source", lambda *_: True)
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
        decision_router,
        "add_tiss_glosa_to_billing_item",
        lambda *args, **kwargs: calls.append(("add", args, kwargs)),
    )
    monkeypatch.setattr(
        decision_router,
        "activate_audit_occurrences",
        lambda *args: calls.append(("activate", args)),
    )
    monkeypatch.setattr(decision_router, "get_audit_occurrences", lambda *_: [{"code": "1602"}])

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
        "establishment": 1,
        "username": "t3076",
    }
    assert calls[1][0] == "activate"
    assert connection.closed


def test_add_tiss_glosa_maps_validation_and_oracle_errors(monkeypatch):
    connection = TransactionConnection()
    patch_edit_context(monkeypatch, connection)
    monkeypatch.setattr(
        decision_router,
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
        decision_router,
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
        decision_router, "gloss_billing_item", lambda *args, **kwargs: gloss_calls.append(kwargs)
    )
    monkeypatch.setattr(
        decision_router,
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


def test_batch_route_forwards_items_and_returns_per_item_duration(monkeypatch):
    connection = TransactionConnection()
    patch_edit_context(monkeypatch, connection)
    received = []
    submitted = []
    progress_calls = []
    monkeypatch.setattr(
        batch_router,
        "execute_billing_item_batch",
        lambda *args, **kwargs: received.append(kwargs)
        or {
            "success": False,
            "operation": "gloss",
            "transaction_id": 2080,
            "elapsed_ms": 1340,
            "succeeded": [{"client_id": "item-1", "elapsed_ms": 900}],
            "failures": [
                {
                    "client_id": "item-2",
                    "message": "Motivo inválido.",
                    "elapsed_ms": 440,
                }
            ],
        },
    )
    monkeypatch.setattr(batch_router, "schedule_endpoint_metric", lambda *_a, **_k: None)
    monkeypatch.setattr(batch_router, "submit_billing_item_batch", submitted.append)
    monkeypatch.setattr(
        batch_router,
        "start_billing_item_batch_progress",
        lambda *args, **kwargs: progress_calls.append((args, kwargs)) or True,
    )
    monkeypatch.setattr(
        batch_router,
        "mark_billing_item_batch_running",
        lambda connection_object, operation_id: progress_calls.append(
            ("running", operation_id)
        )
        or True,
    )
    monkeypatch.setattr(
        batch_router,
        "complete_billing_item_batch_progress",
        lambda _connection, operation_id, result: progress_calls.append(
            ("complete", operation_id, result)
        ),
    )

    with authenticated_client() as client:
        response = client.post(
            "/audits/3702/billing-items/batch?connection=OPS_Projetos&transaction_id=2077",
            json={
                "operation": "gloss",
                "motive_id": 18,
                "tiss_motive_id": 1707,
                "items": [
                    {
                        "client_id": "item-1",
                        "account_number": 5546,
                        "procedure_account_id": 36975,
                        "billed_quantity": 2,
                        "discounted_quantity": 1,
                    },
                    {
                        "client_id": "item-2",
                        "account_number": 5546,
                        "material_account_id": 540,
                        "billed_quantity": 1,
                        "discounted_quantity": 1,
                    },
                ],
            },
        )

    assert response.status_code == 202, response.text
    accepted = response.json()
    assert accepted == {
        "accepted": True,
        "operationId": accepted["operationId"],
        "auditNumber": 3702,
        "operation": "gloss",
        "purpose": "selected_items",
        "displayDetails": {},
        "status": "queued",
        "total": 2,
    }
    assert len(submitted) == 1
    submitted[0]()
    assert received[0]["transaction_id"] == 2077
    assert len(received[0]["payload"].items) == 2
    assert received[0]["responsible_group"] == 62
    assert progress_calls[0][0][1] == accepted["operationId"]
    assert progress_calls[-1][0:2] == ("complete", accepted["operationId"])
    assert connection.closed


def test_batch_route_requires_tiss_reason_for_new_glosa_and_release(monkeypatch):
    monkeypatch.setattr(
        batch_router,
        "get_user_connection",
        lambda *_: (_ for _ in ()).throw(AssertionError("Não deve conectar")),
    )
    item = {
        "client_id": "item-1",
        "account_number": 5546,
        "procedure_account_id": 36975,
        "billed_quantity": 1,
        "discounted_quantity": 1,
        "released_quantity": 1,
    }

    with authenticated_client() as client:
        gloss = client.post(
            "/audits/3702/billing-items/batch?connection=OPS_Projetos&transaction_id=2077",
            json={"operation": "gloss", "motive_id": 18, "items": [item]},
        )
        release = client.post(
            "/audits/3702/billing-items/batch?connection=OPS_Projetos&transaction_id=2077",
            json={"operation": "release", "motive_id": 18, "items": [item]},
        )

    assert gloss.status_code == release.status_code == 422
    assert gloss.json()["detail"] == release.json()["detail"]


def test_access_route_updates_the_item_and_records_the_result(monkeypatch):
    connection = TransactionConnection()
    patch_edit_context(monkeypatch, connection)
    received = []
    monkeypatch.setattr(
        access_route_router,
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
        decision_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: (_ for _ in ()).throw(AssertionError("Não deve conectar"))),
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
        decision_router,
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
    assert connection.rollbacks == 1

    connection = TransactionConnection()
    patch_edit_context(monkeypatch, connection)
    monkeypatch.setattr(
        decision_router,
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
    assert failure.json()["detail"] == (
        "Não foi possível aplicar a glosa no item. Atualize a análise e tente novamente."
    )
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
        decision_router,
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
        access_route_router,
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


def test_revert_participant_glosa_forwards_context_and_updates_transaction(monkeypatch):
    connection = TransactionConnection()
    patch_edit_context(monkeypatch, connection)
    received = {}
    monkeypatch.setattr(
        participant_router,
        "revert_honoraria_participant_glosa",
        lambda _connection, **kwargs: received.update(kwargs) or 2080,
    )

    with authenticated_client() as client:
        response = client.post(
            "/audits/3702/billing-items/revert-participant-glosa?connection=OPS_Projetos&transaction_id=2077",
            json={
                "account_number": 5546,
                "procedure_account_id": 36975,
                "procedure_participant_id": 7652,
                "work_item_id": 10,
                "motive_id": 38,
                "notes": "  Revisado  ",
            },
        )

    assert response.status_code == 200
    assert response.json() == {"success": True, "transactionId": 2080}
    assert received == {
        "audit_number": 3702,
        "transaction_id": 2077,
        "account_number": 5546,
        "procedure_account_id": 36975,
        "procedure_participant_id": 7652,
        "work_item_id": 10,
        "motive_id": 38,
        "notes": "Revisado",
        "establishment": 1,
        "group_sequence": 62,
        "username": "t3076",
    }
    assert connection.closed


def test_revert_participant_glosa_maps_validation_and_oracle_failures(monkeypatch):
    connection = TransactionConnection()
    patch_edit_context(monkeypatch, connection)
    monkeypatch.setattr(
        participant_router,
        "revert_honoraria_participant_glosa",
        lambda *_args, **_kwargs: (_ for _ in ()).throw(ValueError("Motivo inválido.")),
    )

    with authenticated_client() as client:
        validation = client.post(
            "/audits/3702/billing-items/revert-participant-glosa?connection=OPS_Projetos&transaction_id=2077",
            json={
                "account_number": 5546,
                "procedure_account_id": 36975,
                "procedure_participant_id": 7652,
                "work_item_id": 10,
                "motive_id": 38,
            },
        )
    assert validation.status_code == 422
    assert validation.json()["detail"] == "Motivo inválido."
    assert connection.rollbacks == 1
    assert connection.closed

    connection = TransactionConnection()
    patch_edit_context(monkeypatch, connection)
    monkeypatch.setattr(
        participant_router,
        "revert_honoraria_participant_glosa",
        lambda *_args, **_kwargs: (_ for _ in ()).throw(RuntimeError("Tasy indisponível")),
    )
    with authenticated_client() as client:
        failure = client.post(
            "/audits/3702/billing-items/revert-participant-glosa?connection=OPS_Projetos&transaction_id=2077",
            json={
                "account_number": 5546,
                "procedure_account_id": 36975,
                "procedure_participant_id": 7652,
                "work_item_id": 10,
                "motive_id": 38,
            },
        )
    assert failure.status_code == 502
    assert failure.json()["detail"] == (
        "Não foi possível desfazer a glosa do participante. "
        "Atualize a análise e tente novamente."
    )
    assert connection.rollbacks == 1
    assert connection.closed


def test_batch_progress_endpoints_scope_to_connection_and_report_lock(monkeypatch):
    listed = []
    job = {"operationId": "op-1", "auditNumber": 3702, "status": "running"}
    connection = TransactionConnection()
    monkeypatch.setattr(batch_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        batch_router,
        "list_billing_item_batch_progress",
        lambda _connection, **kwargs: listed.append(kwargs) or [job],
    )
    monkeypatch.setattr(
        batch_router,
        "get_active_billing_item_batch",
        lambda _db_connection, connection_name, audit_number: {
            "operationId": "op-1",
            "auditNumber": audit_number,
            "connection": connection_name,
        },
    )

    with authenticated_client() as client:
        items = client.get("/audits/billing-items/batches?connection=OPS_Projetos")
        lock = client.get(
            "/audits/3702/billing-items/batch-lock?connection=OPS_Projetos"
        )

    assert items.status_code == 200
    assert items.json() == {"items": [job]}
    assert listed == [{"connection": "OPS_Projetos", "username": "t3076", "limit": 100}]
    assert lock.status_code == 200
    assert lock.json() == {
        "locked": True,
        "operation": {
            "operationId": "op-1",
            "auditNumber": 3702,
            "connection": "OPS_Projetos",
        },
    }
    assert connection.closed


def test_batch_route_rejects_existing_shared_lock(monkeypatch):
    connection = TransactionConnection()
    monkeypatch.setattr(batch_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(batch_router, "start_billing_item_batch_progress", lambda *_a, **_k: False)
    payload = {
        "operation": "undo_gloss",
        "motive_id": 38,
        "items": [
            {
                "client_id": "item-1",
                "account_number": 5546,
                "material_account_id": 540,
                "billed_quantity": 1,
            }
        ],
    }

    with authenticated_client() as client:
        response = client.post(
            "/audits/3702/billing-items/batch?connection=OPS_Projetos&transaction_id=2077",
            json=payload,
        )

    assert response.status_code == 409
    assert "Já existe um lote" in response.json()["detail"]
    assert connection.closed


def test_batch_route_discards_reservation_and_rolls_back_setup_failure(monkeypatch):
    connection = TransactionConnection()
    patch_edit_context(monkeypatch, connection)
    discarded = []
    reserved_ids = []
    metrics = []
    monkeypatch.setattr(
        batch_router,
        "start_billing_item_batch_progress",
        lambda _connection, operation_id, **_kwargs: reserved_ids.append(operation_id)
        or True,
    )
    monkeypatch.setattr(
        batch_router,
        "get_audit_editability",
        lambda *_: (_ for _ in ()).throw(RuntimeError("Falha ao carregar grupo")),
    )
    monkeypatch.setattr(
        batch_router,
        "discard_billing_item_batch_progress",
        lambda _connection, operation_id: discarded.append(operation_id),
    )
    monkeypatch.setattr(
        batch_router,
        "schedule_endpoint_metric",
        lambda *args, **kwargs: metrics.append((args, kwargs)),
    )
    payload = {
        "operation": "undo_gloss",
        "motive_id": 38,
        "items": [
            {
                "client_id": "item-1",
                "account_number": 5546,
                "material_account_id": 540,
                "billed_quantity": 1,
            }
        ],
    }

    with authenticated_client() as client:
        response = client.post(
            "/audits/3702/billing-items/batch?connection=OPS_Projetos&transaction_id=2077",
            json=payload,
        )

    assert response.status_code == 502
    assert "Falha ao carregar grupo" not in response.json()["detail"]
    assert discarded == reserved_ids
    assert connection.rollbacks == 1
    assert connection.closed
    assert metrics[0][1]["error"] is not None


def test_batch_worker_marks_progress_failed_when_decision_raises(monkeypatch):
    connection = TransactionConnection()
    patch_edit_context(monkeypatch, connection)
    submitted = []
    failures = []
    events = []
    monkeypatch.setattr(batch_router, "start_billing_item_batch_progress", lambda *_a, **_k: True)
    monkeypatch.setattr(
        batch_router,
        "mark_billing_item_batch_running",
        lambda *_args: True,
    )
    monkeypatch.setattr(batch_router, "submit_billing_item_batch", submitted.append)
    monkeypatch.setattr(batch_router, "schedule_endpoint_metric", lambda *_a, **_k: None)
    monkeypatch.setattr(
        batch_router,
        "execute_billing_item_batch",
        lambda *_a, **_k: (_ for _ in ()).throw(RuntimeError("Execução Tasy falhou")),
    )
    monkeypatch.setattr(
        batch_router,
        "fail_billing_item_batch_progress",
        lambda _connection, operation_id, error: failures.append((operation_id, error)),
    )
    monkeypatch.setattr(
        batch_router,
        "record_audit_event",
        lambda *args, **kwargs: events.append(kwargs),
    )
    payload = {
        "operation": "undo_gloss",
        "motive_id": 38,
        "items": [
            {
                "client_id": "item-1",
                "account_number": 5546,
                "material_account_id": 540,
                "billed_quantity": 1,
            }
        ],
    }

    with authenticated_client() as client:
        response = client.post(
            "/audits/3702/billing-items/batch?connection=OPS_Projetos&transaction_id=2077",
            json=payload,
        )

    assert response.status_code == 202
    submitted[0]()
    assert failures[0][0] == response.json()["operationId"]
    assert isinstance(failures[0][1], RuntimeError)
    assert str(failures[0][1]) == "Execução Tasy falhou"
    assert events[-1]["outcome"] == "FAILED"
    assert events[-1]["error_summary"] == "Execução Tasy falhou"
