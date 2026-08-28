import pytest
from fastapi.testclient import TestClient

from app.auth import require_authenticated_connection
from app.main import app
from app.models import audit_search as audit_search_model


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
    monkeypatch.setattr(audit_search_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(audit_search_model, "record_log", lambda *_: None)

    def execute(_, filters, username, establishment, previous_transaction_id):
        received.update({
            "filters": filters,
            "username": username,
            "establishment": establishment,
            "previous_transaction_id": previous_transaction_id,
        })
        return 3001, [], "nr_seq_prestador=127;"

    monkeypatch.setattr(audit_search_model, "execute_audit_search", execute)

    response = client.post("/audits/search?connection=OPS_Projetos", json={
        "provider_code": 127,
        "status_codes": ["A", "G"],
        "analysis_situation": 1,
        "analysis_origin_scope": "interchange",
        "value_filter": "releasedValue",
        "amount_from": "100.50",
        "amount_to": "200.00",
    })

    assert response.status_code == 200
    assert response.json() == {"transactionId": 3001, "audits": []}
    assert received["username"] == "t3076"
    assert received["establishment"] == 1
    assert received["filters"]["provider_code"] == 127
    assert received["filters"]["status_codes"] == ["A", "G"]
    assert received["filters"]["value_filter"] == "releasedValue"
    assert connection.closed is True


def test_search_audit_providers_uses_the_session_establishment(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(audit_search_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audit_search_model,
        "search_providers",
        lambda _, name, establishment: [{"id": str(establishment), "name": name}],
    )

    response = client.get("/audits/provider-search?connection=OPS_Projetos&name=Hospital")

    assert response.status_code == 200
    assert response.json() == [{"id": "1", "name": "Hospital"}]
    assert connection.closed is True
