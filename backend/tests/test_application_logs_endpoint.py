import pytest
from fastapi.testclient import TestClient

from app.security.session import require_authenticated_connection
from app.main import app


@pytest.fixture
def client():
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos",
        "username": "t3590",
        "profile_code": 10,
        "profile_role": "G",
        "establishment": 1,
    }
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_list_audit_events_uses_the_oracle_query_and_session_scope(client, monkeypatch):
    calls = {}

    class FakeConnection:
        closed = False

        def close(self):
            self.closed = True

    db_connection = FakeConnection()

    def fake_query(connection, **filters):
        calls["connection"] = connection
        calls["filters"] = filters
        return {"items": [], "total": 0, "offset": filters["offset"], "limit": filters["limit"]}

    monkeypatch.setattr("app.routers.application_logs.get_user_connection", lambda *_: db_connection)
    monkeypatch.setattr("app.routers.application_logs.query_audit_events", fake_query)

    response = client.get(
        "/logs/?connection=OPS_Projetos&date_from=2026-10-01&date_to=2026-10-06"
        "&category=ACCESS&limit=25"
    )

    assert response.status_code == 200
    assert response.json() == {"items": [], "total": 0, "offset": 0, "limit": 25}
    assert calls["connection"] is db_connection
    assert calls["filters"]["establishment"] == 1
    assert calls["filters"]["environment"]
    assert calls["filters"]["category"] == "ACCESS"
    assert calls["filters"]["limit"] == 25
    assert db_connection.closed
