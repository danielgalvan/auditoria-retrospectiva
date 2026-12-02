import pytest
from fastapi.testclient import TestClient

from app.security.session import require_authenticated_connection
from app.main import app

from tests.audit_endpoint_helpers import as_managed_connection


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
    monkeypatch.setattr(
        "app.routers.observability.application_logs.has_management_role",
        lambda _session: True,
    )

    def fake_query(connection, **filters):
        calls["connection"] = connection
        calls["filters"] = filters
        return {
            "items": [],
            "total": 0,
            "offset": filters["offset"],
            "limit": filters["limit"],
        }

    monkeypatch.setattr(
        "app.routers.observability.application_logs.managed_user_connection",
        as_managed_connection(lambda *_: db_connection),
    )
    monkeypatch.setattr(
        "app.routers.observability.application_logs.query_audit_events", fake_query
    )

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


@pytest.mark.parametrize(
    ("session_changes", "query", "expected_status"),
    [
        ({"profile_role": "A"}, "date_from=2026-10-01&date_to=2026-10-06", 403),
        ({"establishment": None}, "date_from=2026-10-01&date_to=2026-10-06", 403),
        ({}, "date_from=2026-10-07&date_to=2026-10-06", 422),
        ({}, "date_from=2025-10-01&date_to=2026-10-02", 422),
    ],
)
def test_list_audit_events_rejects_invalid_access_and_periods(
    client, monkeypatch, session_changes, query, expected_status
):
    session = {
        "connection": "OPS_Projetos",
        "username": "t3590",
        "profile_code": 10,
        "profile_role": "G",
        "establishment": 1,
    }
    session.update(session_changes)
    app.dependency_overrides[require_authenticated_connection] = lambda: session
    called = []
    monkeypatch.setattr(
        "app.routers.observability.application_logs.managed_user_connection",
        as_managed_connection(lambda *_: called.append("connect")),
    )
    monkeypatch.setattr(
        "app.routers.observability.application_logs.has_management_role",
        lambda session: session.get("profile_role") == "G",
    )

    def validate_oracle_range(_connection, **filters):
        called.append("query")
        if filters["date_to"] < filters["date_from"]:
            raise RuntimeError("ORA-20011: Informe um intervalo de datas válido.")
        if (filters["date_to"] - filters["date_from"]).days > 365:
            raise RuntimeError("ORA-20016: O período excede 366 dias.")
        return {"items": [], "total": 0, "offset": 0, "limit": 50}

    monkeypatch.setattr(
        "app.routers.observability.application_logs.query_audit_events",
        validate_oracle_range,
    )

    response = client.get(f"/logs/?connection=OPS_Projetos&{query}")

    assert response.status_code == expected_status
    if expected_status == 403:
        assert called == []
    else:
        # A validação do período é responsabilidade do package Oracle.
        assert called == ["connect", "query"]


def test_list_audit_events_reports_oracle_failure_and_closes_connection(
    client, monkeypatch
):
    class FakeConnection:
        closed = False

        def close(self):
            self.closed = True

    db_connection = FakeConnection()
    monkeypatch.setattr(
        "app.routers.observability.application_logs.has_management_role",
        lambda _session: True,
    )
    monkeypatch.setattr(
        "app.routers.observability.application_logs.managed_user_connection",
        as_managed_connection(lambda *_: db_connection),
    )

    def fail_query(*_args, **_kwargs):
        raise RuntimeError("Detalhe Oracle não deve ser devolvido")

    monkeypatch.setattr(
        "app.routers.observability.application_logs.query_audit_events", fail_query
    )

    response = client.get(
        "/logs/?connection=OPS_Projetos&date_from=2026-10-01&date_to=2026-10-06"
    )

    assert response.status_code == 503
    assert response.json() == {
        "detail": "Não foi possível consultar os eventos de auditoria."
    }
    assert "Detalhe Oracle" not in response.text
    assert db_connection.closed


def test_list_audit_events_handles_invalid_establishment_values():
    from app.routers.observability.application_logs import _positive_integer

    assert _positive_integer("12") == 12
    assert _positive_integer(0) is None
    assert _positive_integer(True) is None
    assert _positive_integer("não-numérico") is None
