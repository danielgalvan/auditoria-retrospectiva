from app.routers import responsible_groups as groups_router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client


def test_get_audit_responsible_groups_uses_session_establishment(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(groups_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        groups_router,
        "get_responsible_groups",
        lambda _, establishment: [{"id": 151, "name": f"Grupo {establishment}"}],
    )

    with authenticated_client(establishment=1) as client:
        response = client.get("/audits/responsible-groups?connection=OPS_Projetos")

    assert response.json() == [{"id": 151, "name": "Grupo 1"}]
