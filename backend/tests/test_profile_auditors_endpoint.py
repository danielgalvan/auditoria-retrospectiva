from app.routers import profile_auditors as router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client


def test_access_endpoint_returns_bootstrap_mode_and_permission(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "get_profile_catalog_access",
        lambda _, username, profile: received.update(username=username, profile=profile)
        or {"bootstrapMode": True, "canManage": True},
    )

    with authenticated_client(username="u1", profile_code=42) as client:
        response = client.get("/profile-auditors/access?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == {"bootstrapMode": True, "canManage": True}
    assert received == {"username": "u1", "profile": 42}
    assert connection.closed is True


def test_catalog_endpoint_forwards_search_and_maps_rows(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "get_profile_catalog",
        lambda _, search: received.update(search=search) or [{"profileCode": 42}],
    )

    with authenticated_client() as client:
        response = client.get(
            "/profile-auditors?connection=OPS_Projetos&search=auditor"
        )

    assert response.status_code == 200
    assert response.json() == [{"profileCode": 42}]
    assert received == {"search": "auditor"}
    assert connection.closed is True


def test_bulk_role_endpoint_applies_role_to_selected_profiles(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "save_profile_roles",
        lambda _, codes, role, username: received.update(
            codes=codes, role=role, username=username
        ) or len(codes),
    )
    monkeypatch.setattr(
        router,
        "get_profile_catalog_access",
        lambda *_: {"bootstrapMode": False, "canManage": True},
    )

    with authenticated_client(username="u1", profile_code=42) as client:
        response = client.put(
            "/profile-auditors/bulk/role?connection=OPS_Projetos",
            json={"profile_codes": [42, 43], "role": "G"},
        )

    assert response.status_code == 200
    assert response.json() == {
        "profileCodes": [42, 43],
        "updatedCount": 2,
        "role": "G",
        "roleName": "Gestão",
        "access": {"bootstrapMode": False, "canManage": True},
    }
    assert received == {"codes": [42, 43], "role": "G", "username": "u1"}
    assert connection.closed is True


def test_bulk_role_endpoint_reports_last_manager_conflict(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "save_profile_roles",
        lambda *_: (_ for _ in ()).throw(
            ValueError("Não é possível remover ou alterar o último perfil Gestão elegível.")
        ),
    )

    with authenticated_client() as client:
        response = client.put(
            "/profile-auditors/bulk/role?connection=OPS_Projetos",
            json={"profile_codes": [42], "role": "E"},
        )

    assert response.status_code == 409
    assert "último perfil Gestão" in response.json()["detail"]
    assert connection.closed is True


def test_bulk_role_endpoint_rejects_duplicate_profile_codes():
    with authenticated_client() as client:
        response = client.put(
            "/profile-auditors/bulk/role?connection=OPS_Projetos",
            json={"profile_codes": [42, 42], "role": "E"},
        )

    assert response.status_code == 422


def test_profile_role_endpoint_saves_and_inactivates_only_interface_configuration(monkeypatch):
    connection = FakeConnection()
    calls = []
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "save_profile_role",
        lambda _, profile, role, username: calls.append(("save", profile, role, username)),
    )
    monkeypatch.setattr(
        router,
        "inactivate_profile_role",
        lambda _, profile, username: calls.append(("inactivate", profile, username)),
    )

    with authenticated_client(username="u1") as client:
        saved = client.put(
            "/profile-auditors/42?connection=OPS_Projetos",
            json={"role": "M", "active": True},
        )
        inactivated = client.put(
            "/profile-auditors/42?connection=OPS_Projetos",
            json={"active": False},
        )

    assert saved.status_code == 200
    assert saved.json() == {"profileCode": 42, "active": True}
    assert inactivated.status_code == 200
    assert inactivated.json() == {"profileCode": 42, "active": False}
    assert calls == [("save", 42, "M", "u1"), ("inactivate", 42, "u1")]
    assert connection.closed is True


def test_profile_role_delete_removes_only_interface_configuration(monkeypatch):
    connection = FakeConnection()
    deleted = []
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "delete_profile_role",
        lambda _, profile: deleted.append(profile),
    )

    with authenticated_client() as client:
        response = client.delete("/profile-auditors/42?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == {"removed": True, "profileCode": 42}
    assert deleted == [42]
    assert connection.closed is True
