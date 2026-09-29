import pytest

from app.routers import audit_table_preferences as router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client


def test_get_preference_passes_explicit_source_and_returns_last_modifier(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "resolve_audit_table_preference",
        lambda db, session, preference_type, source: received.update(
            connection=db,
            session=session,
            preference_type=preference_type,
            source=source,
        )
        or {
            "source": "profile",
            "scopeKey": "77",
            "found": True,
            "preference": {"columns": ["auditNumber"]},
            "updatedBy": "user-zé",
        },
    )

    with authenticated_client(profile_code=77, username="ana") as client:
        response = client.get(
            "/audit-table-preferences/layout"
            "?connection=OPS_Projetos&source=profile"
            "&username=attacker&profile_code=1&scope_key=other"
        )

    assert response.status_code == 200
    assert response.json()["updatedBy"] == "user-zé"
    assert response.json()["source"] == "profile"
    assert received["connection"] is connection
    assert received["session"]["username"] == "ana"
    assert received["preference_type"] == "layout"
    assert received["source"] == "profile"
    assert connection.closed is True


def test_get_preference_defaults_to_automatic_precedence(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "resolve_audit_table_preference",
        lambda _, __, preference_type, source: received.update(
            preference_type=preference_type, source=source
        )
        or {"source": "system", "found": False, "preference": None},
    )

    with authenticated_client() as client:
        response = client.get(
            "/audit-table-preferences/multi_sort?connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert received == {"preference_type": "multi_sort", "source": "auto"}


def test_get_preference_rejects_unknown_type_and_source():
    with authenticated_client() as client:
        invalid_type = client.get(
            "/audit-table-preferences/width?connection=OPS_Projetos"
        )
        invalid_source = client.get(
            "/audit-table-preferences/layout"
            "?connection=OPS_Projetos&source=department"
        )

    assert invalid_type.status_code == 422
    assert invalid_source.status_code == 422


def test_put_preference_uses_destination_independent_of_loaded_source(monkeypatch):
    connection = FakeConnection()
    received = {}
    loaded = {}
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "resolve_audit_table_preference",
        lambda db, session, preference_type, source: loaded.update(
            connection=db,
            session=session,
            preference_type=preference_type,
            source=source,
        )
        or {
            "source": "user",
            "found": True,
            "preference": {"columns": ["auditNumber"]},
            "updatedBy": "ana",
        },
    )
    monkeypatch.setattr(
        router,
        "save_audit_table_preference",
        lambda db, session, preference_type, target_scope, preference: received.update(
            connection=db,
            session=session,
            preference_type=preference_type,
            target_scope=target_scope,
            preference=preference,
        )
        or {
            "preferenceSequence": 95,
            "preferenceType": preference_type,
            "targetScope": target_scope,
            "scopeKey": "E",
            "preference": preference,
            "updatedBy": session["username"],
        },
    )

    with authenticated_client(username="ana", profile_code=77, profile_role="E") as client:
        loaded_response = client.get(
            "/audit-table-preferences/layout?connection=OPS_Projetos&source=user"
        )
        response = client.put(
            "/audit-table-preferences/layout/area?connection=OPS_Projetos",
            json={"preference": {"columns": ["auditNumber"]}},
        )

    assert loaded_response.status_code == 200
    assert loaded_response.json()["source"] == "user"
    assert loaded["source"] == "user"
    assert response.status_code == 200
    assert response.json() == {
        "preferenceSequence": 95,
        "preferenceType": "layout",
        "targetScope": "area",
        "scopeKey": "E",
        "preference": {"columns": ["auditNumber"]},
        "updatedBy": "ana",
    }
    assert received["connection"] is connection
    assert received["session"]["username"] == "ana"
    assert received["target_scope"] == "area"
    assert received["preference"] == {"columns": ["auditNumber"]}
    assert connection.closed is True


def test_put_preference_maps_invalid_package_configuration_to_unprocessable_entity(
    monkeypatch,
):
    connection = FakeConnection()
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "save_audit_table_preference",
        lambda *_: (_ for _ in ()).throw(ValueError("Configuração inválida.")),
    )

    with authenticated_client() as client:
        response = client.put(
            "/audit-table-preferences/layout/user?connection=OPS_Projetos",
            json={"preference": {"columns": []}},
        )

    assert response.status_code == 422
    assert response.json()["detail"] == "Configuração inválida."
    assert connection.closed is True


def test_put_preference_reports_missing_active_scope_as_conflict(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "save_audit_table_preference",
        lambda *_: (_ for _ in ()).throw(LookupError("Não há perfil ativo na sessão.")),
    )

    with authenticated_client(profile_code=None) as client:
        response = client.put(
            "/audit-table-preferences/layout/profile?connection=OPS_Projetos",
            json={"preference": {"columns": []}},
        )

    assert response.status_code == 409
    assert response.json()["detail"] == "Não há perfil ativo na sessão."


@pytest.mark.parametrize(
    ("target_scope", "payload"),
    [
        ("system", {"preference": {}}),
        ("user", {"preference": []}),
        ("user", {"preference": {}, "source": "profile"}),
        ("user", {"preference": {}, "username": "attacker", "scope_key": "other"}),
    ],
)
def test_put_preference_rejects_invalid_target_or_body(target_scope, payload):
    with authenticated_client() as client:
        response = client.put(
            f"/audit-table-preferences/layout/{target_scope}?connection=OPS_Projetos",
            json=payload,
        )

    assert response.status_code == 422


def test_delete_preference_removes_selected_scope_and_returns_next(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "delete_audit_table_preference",
        lambda db, session, preference_type, target_scope: received.update(
            connection=db,
            session=session,
            preference_type=preference_type,
            target_scope=target_scope,
        )
        or {
            "removed": True,
            "preferenceType": preference_type,
            "deletedScope": target_scope,
            "nextPreference": {
                "source": "profile",
                "found": True,
                "preference": {"columns": ["auditNumber"]},
                "updatedBy": "user-zé",
            },
        },
    )

    with authenticated_client(username="ana", profile_code=77) as client:
        response = client.delete(
            "/audit-table-preferences/layout/user?connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert response.json()["removed"] is True
    assert response.json()["deletedScope"] == "user"
    assert response.json()["nextPreference"]["source"] == "profile"
    assert response.json()["nextPreference"]["updatedBy"] == "user-zé"
    assert received["connection"] is connection
    assert received["session"]["username"] == "ana"
    assert received["preference_type"] == "layout"
    assert received["target_scope"] == "user"
    assert connection.closed is True


def test_delete_preference_returns_not_found_when_scope_has_no_saved_config(
    monkeypatch,
):
    connection = FakeConnection()
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "delete_audit_table_preference",
        lambda *_: (_ for _ in ()).throw(
            router.PreferenceNotFoundError("Configuração não encontrada.")
        ),
    )

    with authenticated_client() as client:
        response = client.delete(
            "/audit-table-preferences/layout/user?connection=OPS_Projetos"
        )

    assert response.status_code == 404
    assert response.json()["detail"] == "Configuração não encontrada."


def test_delete_preference_rejects_system_scope_without_calling_service(monkeypatch):
    monkeypatch.setattr(
        router,
        "delete_audit_table_preference",
        lambda *_: (_ for _ in ()).throw(AssertionError("Não deve chamar delete")),
    )

    with authenticated_client() as client:
        response = client.delete(
            "/audit-table-preferences/layout/system?connection=OPS_Projetos"
        )

    assert response.status_code == 422
