from app.routers import audit_context as context_router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client


def test_get_audit_technical_details_returns_data(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(context_router, "get_user_connection", lambda *_: connection)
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
    monkeypatch.setattr(context_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        context_router,
        "get_audit_analysis_timing",
        lambda *_: {"currentGroup": "Grupo técnico", "totalAnalysisTime": "02:10"},
    )

    with authenticated_client() as client:
        response = client.get("/audits/8338/analysis-timing?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json()["currentGroup"] == "Grupo técnico"
