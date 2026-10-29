import pytest
from fastapi.testclient import TestClient

from app.security.session import require_authenticated_connection
from app.main import app
from app.routers.messages.audit import audit_message_catalogs as catalogs_router

from tests.audit_endpoint_helpers import as_managed_connection


class FakeConnection:
    def __init__(self):
        self.closed = False

    def close(self):
        self.closed = True


@pytest.fixture
def client():
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos",
        "username": "t3590",
    }
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_message_catalogs_return_oracle_data(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(catalogs_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        catalogs_router,
        "get_audit_message_auditor_types",
        lambda _: [{"code": "M", "description": "Médico"}],
    )
    monkeypatch.setattr(
        catalogs_router,
        "get_audit_message_council_ufs",
        lambda _: [{"code": "PR", "description": "Paraná"}],
    )

    types_response = client.get("/audits/message-auditor-types?connection=OPS_Projetos")
    ufs_response = client.get("/audits/message-council-ufs?connection=OPS_Projetos")

    assert types_response.status_code == 200
    assert types_response.json() == [{"code": "M", "description": "Médico"}]
    assert ufs_response.status_code == 200
    assert ufs_response.json() == [{"code": "PR", "description": "Paraná"}]
    assert connection.closed is True


def test_message_auditor_search_forwards_the_term(client, monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(catalogs_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        catalogs_router,
        "search_audit_message_auditors",
        lambda _, term: received.update(term=term)
        or [{"code": "87", "name": "Ana Silva"}],
    )

    response = client.get("/audits/message-auditors?connection=OPS_Projetos&term=Ana")

    assert response.status_code == 200
    assert response.json() == [{"code": "87", "name": "Ana Silva"}]
    assert received == {"term": "Ana"}
    assert connection.closed is True
