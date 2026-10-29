from app.routers.audit.workflow import responsible_groups as groups_router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client, as_managed_connection



def test_get_audit_responsible_groups_uses_session_establishment(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(groups_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        groups_router,
        "get_responsible_groups",
        lambda _, establishment: [{"id": 151, "name": f"Grupo {establishment}"}],
    )

    with authenticated_client(establishment=1) as client:
        response = client.get("/audits/responsible-groups?connection=OPS_Projetos")

    assert response.json() == [{"id": 151, "name": "Grupo 1"}]


def test_get_forwarding_groups_uses_audit_group_and_session_establishment(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(groups_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        groups_router,
        "get_audit_editability",
        lambda db_connection, audit_number, username: received.update(
            editability=(db_connection, audit_number, username)
        )
        or {"responsibleGroup": "61"},
    )
    monkeypatch.setattr(
        groups_router,
        "get_forwarding_groups",
        lambda db_connection, establishment, current_group: received.update(
            groups=(db_connection, establishment, current_group)
        )
        or [{"id": 151, "name": "Grupo de destino"}],
    )

    with authenticated_client(establishment=4, username="t3590") as client:
        response = client.get(
            "/audits/forwarding-groups?audit_number=9885&connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert response.json() == [{"id": 151, "name": "Grupo de destino"}]
    assert received["editability"] == (connection, 9885, "t3590")
    assert received["groups"] == (connection, 4, 61)
    assert connection.closed is True


def test_get_forwarding_groups_returns_conflict_when_current_group_is_missing(
    monkeypatch,
):
    connection = FakeConnection()
    monkeypatch.setattr(groups_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        groups_router,
        "get_audit_editability",
        lambda *_: {"responsibleGroup": None},
    )
    monkeypatch.setattr(
        groups_router,
        "get_forwarding_groups",
        lambda *_: (_ for _ in ()).throw(AssertionError("Não deveria consultar grupos")),
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/forwarding-groups?audit_number=9885&connection=OPS_Projetos"
        )

    assert response.status_code == 409
    assert response.json()["detail"] == (
        "Não foi possível identificar o grupo atual da auditoria."
    )
    assert connection.closed is True
