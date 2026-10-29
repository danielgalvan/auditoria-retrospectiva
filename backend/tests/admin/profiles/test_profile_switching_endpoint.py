from app.routers.admin.profiles import profile_switching as router
from app.schemas.admin.profiles.profile_switching import SwitchProfilePayload
from tests.audit_endpoint_helpers import authenticated_client, as_managed_connection
import pytest



class FakeConnection:
    def __init__(self):
        self.closed = False
        self.commits = 0
        self.rollbacks = 0

    def commit(self):
        self.commits += 1

    def rollback(self):
        self.rollbacks += 1

    def close(self):
        self.closed = True


def test_list_profiles_marks_the_current_session_profile(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "get_available_profiles",
        lambda *_: [
            {"profileCode": 42, "description": "Gestores", "role": "G"},
            {"profileCode": 77, "description": "Enfermagem", "role": "E"},
        ],
    )

    with authenticated_client(username="u1", profile_code=42) as client:
        response = client.get("/profile-switcher?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == {
        "currentProfileCode": 42,
        "profiles": [
            {"profileCode": 42, "description": "Gestores", "role": "G", "current": True},
            {
                "profileCode": 77,
                "description": "Enfermagem",
                "role": "E",
                "current": False,
            },
        ],
    }
    assert connection.closed is True


def test_switch_profile_persists_choice_applies_context_and_updates_session(monkeypatch):
    connection = FakeConnection()
    calls = []
    received_sessions = []

    def get_connection(_connection, session):
        received_sessions.append(session)
        return connection

    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(get_connection))
    monkeypatch.setattr(
        router,
        "get_available_profiles",
        lambda *_: [
            {
                "profileCode": 77,
                "description": "Enfermagem",
                "role": "E",
                "roleName": "Enfermagem",
            }
        ],
    )
    monkeypatch.setattr(
        router,
        "save_last_profile",
        lambda *args: calls.append(("save", *args[1:])),
    )
    monkeypatch.setattr(
        router,
        "initialize_user_context",
        lambda *args: calls.append(("context", *args[1:])),
    )

    with authenticated_client(
        username="u1", establishment=3, profile_code=42
    ) as client:
        response = client.put(
            "/profile-switcher/current?connection=OPS_Projetos",
            json={"profile_code": 77},
        )

    assert response.status_code == 200
    assert response.json() == {
        "profileCode": 77,
        "profileName": "Enfermagem",
        "role": "E",
        "roleName": "Enfermagem",
    }
    assert calls == [
        ("save", "u1", 77),
        ("context", "u1", 3, 77),
    ]
    assert connection.commits == 1
    assert connection.rollbacks == 0
    assert connection.closed is True
    assert received_sessions[0]["profile_code"] == 77
    assert received_sessions[0]["profile_name"] == "Enfermagem"


def test_switch_profile_rejects_profile_outside_the_users_available_catalog(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(router, "get_available_profiles", lambda *_: [])

    with authenticated_client(username="u1", profile_code=42) as client:
        response = client.put(
            "/profile-switcher/current?connection=OPS_Projetos",
            json={"profile_code": 999},
        )

    assert response.status_code == 403
    assert "não está disponível" in response.json()["detail"]
    assert connection.commits == 0
    assert connection.closed is True


def test_switch_profile_rolls_back_if_access_is_revoked_after_listing(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "get_available_profiles",
        lambda *_: [{"profileCode": 77, "description": "Enfermagem", "role": "E"}],
    )
    monkeypatch.setattr(
        router,
        "save_last_profile",
        lambda *_: (_ for _ in ()).throw(LookupError("Perfil revogado")),
    )

    with authenticated_client(username="u1", profile_code=42) as client:
        response = client.put(
            "/profile-switcher/current?connection=OPS_Projetos",
            json={"profile_code": 77},
        )

    assert response.status_code == 403
    assert response.json()["detail"] == "Perfil revogado"
    assert connection.commits == 0
    assert connection.rollbacks == 1
    assert connection.closed is True


def test_switch_profile_rolls_back_if_oracle_context_cannot_be_changed(monkeypatch):
    connection = FakeConnection()
    calls = []
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "get_available_profiles",
        lambda *_: [{"profileCode": 77, "description": "Enfermagem", "role": "E"}],
    )
    monkeypatch.setattr(router, "save_last_profile", lambda *_: calls.append("saved"))
    monkeypatch.setattr(
        router,
        "initialize_user_context",
        lambda *_: (_ for _ in ()).throw(RuntimeError("context failed")),
    )

    session = {
        "username": "u1",
        "connection": "OPS_Projetos",
        "establishment": 3,
        "profile_code": 42,
    }
    with pytest.raises(RuntimeError, match="context failed"):
        router.switch_current_profile(
            SwitchProfilePayload(profile_code=77), "OPS_Projetos", session
        )

    assert calls == ["saved"]
    assert connection.commits == 0
    assert connection.rollbacks == 1
    assert connection.closed is True
    assert session["profile_code"] == 42
