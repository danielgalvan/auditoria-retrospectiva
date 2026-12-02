import pytest

from app.routers.audit.context import audit_context as context_router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client, as_managed_connection



@pytest.fixture(autouse=True)
def manager_check_uses_test_role(monkeypatch):
    monkeypatch.setattr(
        context_router,
        "has_management_role",
        lambda session: session.get("profile_role") == "G",
    )


def test_get_audit_technical_details_returns_data(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(context_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        context_router,
        "get_audit_technical_data",
        lambda *_: {"auditNumber": 8338, "amountPresented": "R$ 1.811,06"},
    )

    with authenticated_client() as client:
        response = client.get("/audits/8338/technical-data?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json()["amountPresented"] == "R$ 1.811,06"


def test_get_analysis_timing_returns_oracle_context(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(context_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        context_router,
        "get_audit_analysis_timing",
        lambda *_: {"currentGroup": "Grupo técnico", "totalAnalysisTime": "02:10"},
    )

    with authenticated_client() as client:
        response = client.get("/audits/8338/analysis-timing?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json()["currentGroup"] == "Grupo técnico"


def test_technical_details_require_a_search_transaction(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(context_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        context_router,
        "get_audit_technical_data",
        lambda *_: (_ for _ in ()).throw(AssertionError("Não deveria consultar")),
    )

    with authenticated_client(audit_search_transaction_id=None) as client:
        response = client.get("/audits/8338/technical-data?connection=OPS_Projetos")

    assert response.status_code == 409
    assert response.json()["detail"] == (
        "Execute uma pesquisa antes de abrir os detalhes da auditoria."
    )
    assert connection.closed is True


def test_technical_details_return_not_found_for_missing_data(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(context_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(context_router, "get_audit_technical_data", lambda *_: None)

    with authenticated_client(audit_search_transaction_id=2415) as client:
        response = client.get("/audits/8338/technical-data?connection=OPS_Projetos")

    assert response.status_code == 404
    assert response.json()["detail"] == "Dados técnicos não encontrados para a análise"
    assert connection.closed is True


def test_analysis_timing_returns_not_found_when_oracle_has_no_timing(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(context_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(context_router, "get_audit_analysis_timing", lambda *_: None)

    with authenticated_client() as client:
        response = client.get("/audits/8338/analysis-timing?connection=OPS_Projetos")

    assert response.status_code == 404
    assert response.json()["detail"] == "Tempos da análise não encontrados"
    assert connection.closed is True


def test_group_details_are_available_to_management_profile(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(context_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        context_router,
        "get_audit_group_details",
        lambda *_: [{"sequence": 12, "groupName": "Grupo técnico"}],
    )

    with authenticated_client(profile_role="G") as client:
        response = client.get("/audits/8338/group-details?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json()[0]["groupName"] == "Grupo técnico"
    assert connection.closed


def test_group_details_require_management_profile(monkeypatch):
    monkeypatch.setattr(
        context_router,
        "get_audit_group_details",
        lambda *_: (_ for _ in ()).throw(AssertionError("Não deveria consultar")),
    )

    with authenticated_client(profile_role="A") as client:
        response = client.get("/audits/8338/group-details?connection=OPS_Projetos")

    assert response.status_code == 403
    assert response.json()["detail"] == (
        "Apenas usuários com papel Gestão podem consultar os detalhes dos grupos."
    )


def test_access_data_is_available_to_management_profile(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(context_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        context_router,
        "get_audit_access_data",
        lambda *_: {"logByAuditor": [], "summaryByGroup": [], "totalAnalysisMinutes": 0},
    )

    with authenticated_client(profile_role="G") as client:
        response = client.get("/audits/8338/access-data?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json()["logByAuditor"] == []
    assert connection.closed


def test_access_data_requires_management_profile(monkeypatch):
    monkeypatch.setattr(
        context_router,
        "get_audit_access_data",
        lambda *_: (_ for _ in ()).throw(AssertionError("Não deveria consultar")),
    )

    with authenticated_client(profile_role="E") as client:
        response = client.get("/audits/8338/access-data?connection=OPS_Projetos")

    assert response.status_code == 403
    assert response.json()["detail"] == (
        "Apenas usuários com papel Gestão podem consultar os dados de acesso."
    )
