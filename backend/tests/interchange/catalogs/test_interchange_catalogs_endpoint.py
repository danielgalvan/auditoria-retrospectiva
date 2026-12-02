import pytest
from fastapi.testclient import TestClient

from app.security.session import require_authenticated_connection
from app.main import app
from app.routers.interchange import interchange_catalogs as catalogs_router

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


def test_interchange_catalogs_return_procedure_origins_and_doctors(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        catalogs_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        catalogs_router,
        "get_interchange_procedure_origins",
        lambda _: [{"code": "T", "description": "TUSS"}],
    )
    monkeypatch.setattr(
        catalogs_router,
        "get_interchange_report_doctors_for_user",
        lambda *_: [
            {
                "code": "287",
                "name": "Diego Miranda",
                "status": "A",
                "isCurrentUser": False,
            }
        ],
    )

    origins_response = client.get(
        "/audits/interchange-procedure-origins?connection=OPS_Projetos"
    )
    doctors_response = client.get(
        "/audits/interchange-report-doctors?connection=OPS_Projetos"
    )

    assert origins_response.status_code == 200
    assert origins_response.json() == [{"code": "T", "description": "TUSS"}]
    assert doctors_response.status_code == 200
    assert doctors_response.json() == [
        {
            "code": "287",
            "name": "Diego Miranda",
            "status": "A",
            "isCurrentUser": False,
        }
    ]
    assert connection.closed is True


def test_nurse_report_doctors_returns_only_the_configured_active_pair(
    client, monkeypatch
):
    session = {
        "connection": "OPS_Projetos",
        "username": "ENF01",
        "profile_role": "E",
    }
    app.dependency_overrides[require_authenticated_connection] = lambda: session
    connection = FakeConnection()
    calls = []
    monkeypatch.setattr(
        catalogs_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        catalogs_router,
        "get_interchange_report_doctors_for_user",
        lambda _, username, role: (
            calls.append((username, role))
            or [
                {
                    "code": "205",
                    "name": "Dra. Ana",
                    "status": "A",
                    "isCurrentUser": False,
                }
            ]
        ),
    )

    response = client.get("/audits/interchange-report-doctors?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == [
        {
            "code": "205",
            "name": "Dra. Ana",
            "status": "A",
            "isCurrentUser": False,
        }
    ]
    assert calls == [("ENF01", "E")]
    assert connection.closed is True


def test_report_doctors_marks_only_the_logged_in_active_physician(client, monkeypatch):
    session = {
        "connection": "OPS_Projetos",
        "username": "DOC01",
        "profile_role": "M",
    }
    app.dependency_overrides[require_authenticated_connection] = lambda: session
    connection = FakeConnection()
    monkeypatch.setattr(
        catalogs_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        catalogs_router,
        "get_interchange_report_doctors_for_user",
        lambda _, username, role: [
            {"code": "205", "name": "Dra. Ana", "status": "A", "isCurrentUser": True},
            {"code": "206", "name": "Dr. Bruno", "status": "A", "isCurrentUser": False},
        ],
    )

    response = client.get("/audits/interchange-report-doctors?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == [
        {"code": "205", "name": "Dra. Ana", "status": "A", "isCurrentUser": True},
        {"code": "206", "name": "Dr. Bruno", "status": "A", "isCurrentUser": False},
    ]
    assert connection.closed is True


def test_interchange_procedure_search_forwards_origin_and_term(client, monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        catalogs_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        catalogs_router,
        "search_interchange_procedures",
        lambda _, origin, term: (
            received.update(origin=origin, term=term)
            or [{"code": "10101012", "description": "Consulta"}]
        ),
    )

    response = client.get(
        "/audits/interchange-procedures?connection=OPS_Projetos"
        "&ie_origem_proced=T&term=Con"
    )

    assert response.status_code == 200
    assert received == {"origin": "T", "term": "Con"}
    assert response.json()[0]["code"] == "10101012"


def test_interchange_analysis_data_activates_all_items_before_loading(
    client, monkeypatch
):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        catalogs_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        catalogs_router,
        "activate_billing_items",
        lambda _, audit_number, username: (
            received.update(audit_number=audit_number, username=username) or 2220
        ),
    )
    monkeypatch.setattr(
        catalogs_router,
        "get_interchange_report_analysis_data",
        lambda _, audit_number, transaction_id: (
            received.update(
                data_audit_number=audit_number, transaction_id=transaction_id
            )
            or {"analysisNumber": str(audit_number)}
        ),
    )

    response = client.get(
        "/audits/9885/interchange-report-analysis-data?connection=OPS_Projetos"
    )

    assert response.status_code == 200
    assert response.json() == {"analysisNumber": "9885"}
    assert received == {
        "audit_number": 9885,
        "username": "t3590",
        "data_audit_number": 9885,
        "transaction_id": 2220,
    }
