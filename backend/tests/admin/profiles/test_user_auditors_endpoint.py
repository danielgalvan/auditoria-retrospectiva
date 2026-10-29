import pytest

from app.routers.admin.profiles import user_auditors as router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client, as_managed_connection



def test_catalog_route_forwards_search_and_closes_connection(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "get_user_auditor_catalog",
        lambda _, search: received.update(search=search) or [{"username": "T1"}],
    )

    with authenticated_client() as client:
        response = client.get("/user-auditors?connection=OPS_Projetos&search=ana")

    assert response.status_code == 200
    assert response.json() == [{"username": "T1"}]
    assert received == {"search": "ana"}
    assert connection.closed is True


def test_bulk_role_route_normalizes_users_logs_change_and_closes_connection(monkeypatch):
    connection = FakeConnection()
    received = {}
    events = []
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "save_user_auditor_roles",
        lambda _, usernames, role, updated_by: received.update(
            usernames=usernames, role=role, updated_by=updated_by
        )
        or len(usernames),
    )
    monkeypatch.setattr(router, "record_audit_event", lambda *args, **kwargs: events.append(kwargs))

    with authenticated_client(username="GESTOR") as client:
        response = client.put(
            "/user-auditors/bulk/role?connection=OPS_Projetos",
            json={"usernames": [" t1 ", "t2"], "role": "G"},
        )

    assert response.status_code == 200
    assert response.json() == {"usernames": ["T1", "T2"], "role": "G", "updatedCount": 2}
    assert received == {"usernames": ["T1", "T2"], "role": "G", "updated_by": "GESTOR"}
    assert events[0]["action"] == "user_audit_roles_changed"
    assert connection.closed is True


def test_bulk_role_route_rejects_case_insensitive_duplicate_users():
    with authenticated_client() as client:
        response = client.put(
            "/user-auditors/bulk/role?connection=OPS_Projetos",
            json={"usernames": ["t1", " T1 "], "role": "E"},
        )

    assert response.status_code == 422


@pytest.mark.parametrize("error", [LookupError("Usuário inelegível"), ValueError("Última Gestão")])
def test_bulk_role_route_returns_business_errors_as_422(monkeypatch, error):
    connection = FakeConnection()
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "save_user_auditor_roles",
        lambda *_: (_ for _ in ()).throw(error),
    )

    with authenticated_client() as client:
        response = client.put(
            "/user-auditors/bulk/role?connection=OPS_Projetos",
            json={"usernames": ["T1"], "role": "M"},
        )

    assert response.status_code == 422
    assert response.json()["detail"] == str(error)
    assert connection.closed is True


def test_bulk_delete_route_returns_count_and_logs_removal(monkeypatch):
    connection = FakeConnection()
    events = []
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(router, "delete_user_auditor_roles", lambda *_: 1)
    monkeypatch.setattr(router, "record_audit_event", lambda *args, **kwargs: events.append(kwargs))

    with authenticated_client() as client:
        response = client.request(
            "DELETE",
            "/user-auditors/bulk?connection=OPS_Projetos",
            json={"usernames": ["T1"]},
        )

    assert response.status_code == 200
    assert response.json() == {"usernames": ["T1"], "deletedCount": 1}
    assert events[0]["action"] == "user_audit_roles_removed"
    assert connection.closed is True


def test_bulk_delete_route_maps_last_manager_conflict(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "delete_user_auditor_roles",
        lambda *_: (_ for _ in ()).throw(ValueError("Último usuário Gestão")),
    )

    with authenticated_client() as client:
        response = client.request(
            "DELETE",
            "/user-auditors/bulk?connection=OPS_Projetos",
            json={"usernames": ["T1"]},
        )

    assert response.status_code == 422
    assert "Último usuário Gestão" in response.json()["detail"]
    assert connection.closed is True
