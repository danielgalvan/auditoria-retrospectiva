import pytest
from fastapi import BackgroundTasks
from fastapi.testclient import TestClient

from app.security.session import require_authenticated_connection
from app.main import app
from app.routers import audit_search as audit_search_model


class FakeConnection:
    def __init__(self):
        self.closed = False

    def close(self):
        self.closed = True


@pytest.fixture
def client():
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos",
        "username": "t3076",
    }
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_search_audits_passes_native_filters_and_session_user(client, monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        audit_search_model, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(audit_search_model, "record_log", lambda *_: None)
    monkeypatch.setattr(
        audit_search_model, "schedule_endpoint_metric", lambda *_args, **_kwargs: None
    )

    def execute(_, filters, username, establishment, previous_transaction_id):
        received.update(
            {
                "filters": filters,
                "username": username,
                "establishment": establishment,
                "previous_transaction_id": previous_transaction_id,
            }
        )
        return 3001, [], "nr_seq_prestador=127;"

    monkeypatch.setattr(audit_search_model, "execute_audit_search", execute)

    response = client.post(
        "/audits/search?connection=OPS_Projetos",
        json={
            "provider_code": 127,
            "status_codes": ["A", "G"],
            "analysis_situation": 1,
            "include_pre_technical_stage": True,
            "analysis_origin_scope": "interchange",
            "value_filter": "releasedValue",
            "amount_from": "100.50",
            "amount_to": "200.00",
        },
    )

    assert response.status_code == 200
    assert response.json() == {"transactionId": 3001, "audits": []}
    assert received["username"] == "t3076"
    assert received["establishment"] == 1
    assert received["filters"]["provider_code"] == 127
    assert received["filters"]["status_codes"] == ["A", "G"]
    assert received["filters"]["include_pre_technical_stage"] is True
    assert received["filters"]["value_filter"] == "releasedValue"
    assert connection.closed is True


def test_search_records_unexpected_errors_as_endpoint_metrics(client, monkeypatch):
    connection = FakeConnection()
    recorded = {}
    monkeypatch.setattr(
        audit_search_model, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        audit_search_model,
        "execute_audit_search",
        lambda *_: (_ for _ in ()).throw(RuntimeError("Oracle indisponível")),
    )
    monkeypatch.setattr(
        audit_search_model,
        "schedule_endpoint_metric",
        lambda *args, **kwargs: recorded.update(args=args, kwargs=kwargs),
    )

    with pytest.raises(RuntimeError, match="Oracle indisponível"):
        audit_search_model.search_audits(
            audit_search_model.AuditSearchPayload(),
            BackgroundTasks(),
            "OPS_Projetos",
            {"username": "t3076"},
        )

    assert recorded["args"][1] == "OPS_Projetos"
    assert isinstance(recorded["kwargs"]["error"], RuntimeError)
    assert connection.closed is True


def test_search_audit_providers_uses_the_session_establishment(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        audit_search_model, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        audit_search_model,
        "search_providers",
        lambda _, name, establishment: [{"id": str(establishment), "name": name}],
    )

    response = client.get(
        "/audits/provider-search?connection=OPS_Projetos&name=Hospital"
    )

    assert response.status_code == 200
    assert response.json() == [{"id": "1", "name": "Hospital"}]
    assert connection.closed is True
