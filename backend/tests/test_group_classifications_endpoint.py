import pytest

from app.routers import group_classifications as router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client


def test_catalog_endpoint_uses_establishment_from_authenticated_session(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "get_group_classification_catalog",
        lambda _, establishment: received.update(establishment=establishment)
        or [{"classificationSequence": 12, "enabled": False}],
    )

    with authenticated_client(establishment=2) as client:
        response = client.get("/group-classifications/catalog?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == [{"classificationSequence": 12, "enabled": False}]
    assert received == {"establishment": 2}
    assert connection.closed is True


def test_configured_classifications_endpoint_uses_session_establishment(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "get_configured_group_classifications",
        lambda _, establishment: received.update(establishment=establishment)
        or [{"classificationSequence": 12}],
    )

    with authenticated_client(establishment=3) as client:
        response = client.get("/group-classifications?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == [{"classificationSequence": 12}]
    assert received == {"establishment": 3}
    assert connection.closed is True


def test_post_classification_enables_it_for_session_establishment(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "enable_group_classification",
        lambda _, classification, establishment, username: received.update(
            classification=classification,
            establishment=establishment,
            username=username,
        )
        or 91,
    )

    with authenticated_client(establishment=2, username="t3590") as client:
        response = client.post(
            "/group-classifications/12?connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert response.json() == {
        "configurationSequence": 91,
        "classificationSequence": 12,
        "establishment": 2,
        "enabled": True,
    }
    assert received == {
        "classification": 12,
        "establishment": 2,
        "username": "t3590",
    }


def test_post_classification_returns_not_found_for_inactive_core_row(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "enable_group_classification",
        lambda *_: (_ for _ in ()).throw(
            ValueError("Classificação ativa não encontrada para o estabelecimento informado.")
        ),
    )

    with authenticated_client(establishment=2) as client:
        response = client.post(
            "/group-classifications/12?connection=OPS_Projetos"
        )

    assert response.status_code == 404
    assert "Classificação ativa não encontrada" in response.json()["detail"]


def test_put_classification_inactivates_without_deleting(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "disable_group_classification",
        lambda _, classification, establishment, username: received.update(
            classification=classification,
            establishment=establishment,
            username=username,
        ),
    )

    with authenticated_client(establishment=2, username="t3590") as client:
        response = client.put(
            "/group-classifications/12?connection=OPS_Projetos",
            json={"active": False},
        )

    assert response.status_code == 200
    assert response.json() == {
        "configurationSequence": None,
        "active": False,
        "classificationSequence": 12,
        "establishment": 2,
    }
    assert received == {
        "classification": 12,
        "establishment": 2,
        "username": "t3590",
    }


def test_put_classification_reactivates_existing_configuration(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "enable_group_classification",
        lambda _, classification, establishment, username: received.update(
            classification=classification,
            establishment=establishment,
            username=username,
        )
        or 91,
    )

    with authenticated_client(establishment=2, username="t3590") as client:
        response = client.put(
            "/group-classifications/12?connection=OPS_Projetos",
            json={"active": True},
        )

    assert response.status_code == 200
    assert response.json() == {
        "configurationSequence": 91,
        "active": True,
        "classificationSequence": 12,
        "establishment": 2,
    }
    assert received == {
        "classification": 12,
        "establishment": 2,
        "username": "t3590",
    }


def test_put_classification_returns_not_found_when_reactivation_is_invalid(
    monkeypatch,
):
    connection = FakeConnection()
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "enable_group_classification",
        lambda *_: (_ for _ in ()).throw(
            ValueError("Classificação ativa não encontrada para o estabelecimento informado.")
        ),
    )

    with authenticated_client(establishment=2) as client:
        response = client.put(
            "/group-classifications/12?connection=OPS_Projetos",
            json={"active": True},
        )

    assert response.status_code == 404
    assert "Classificação ativa não encontrada" in response.json()["detail"]


def test_put_classification_returns_not_found_when_inactivation_target_is_missing(
    monkeypatch,
):
    connection = FakeConnection()
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "disable_group_classification",
        lambda *_: (_ for _ in ()).throw(
            ValueError("Classificação habilitada não encontrada.")
        ),
    )

    with authenticated_client(establishment=2) as client:
        response = client.put(
            "/group-classifications/12?connection=OPS_Projetos",
            json={"active": False},
        )

    assert response.status_code == 404
    assert response.json()["detail"] == "Classificação habilitada não encontrada."


def test_delete_classification_removes_classification_and_linked_groups(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "delete_group_classification",
        lambda _, classification, establishment: received.update(
            classification=classification, establishment=establishment
        )
        or 4,
    )

    with authenticated_client(establishment=2) as client:
        response = client.delete(
            "/group-classifications/12?connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert response.json() == {
        "removed": True,
        "classificationSequence": 12,
        "groupsRemoved": 4,
        "establishment": 2,
    }
    assert received == {"classification": 12, "establishment": 2}


def test_delete_classification_returns_not_found_when_configuration_is_missing(
    monkeypatch,
):
    connection = FakeConnection()
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "delete_group_classification",
        lambda *_: (_ for _ in ()).throw(
            ValueError("Classificação configurada não encontrada.")
        ),
    )

    with authenticated_client(establishment=2) as client:
        response = client.delete(
            "/group-classifications/12?connection=OPS_Projetos"
        )

    assert response.status_code == 404
    assert response.json()["detail"] == "Classificação configurada não encontrada."


def test_get_groups_endpoint_uses_classification_and_session_establishment(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "get_groups_by_classification",
        lambda _, classification, establishment: received.update(
            classification=classification, establishment=establishment
        )
        or [{"sequence": 31, "role": "M"}],
    )

    with authenticated_client(establishment=2) as client:
        response = client.get(
            "/group-classifications/12/groups?connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert response.json() == [{"sequence": 31, "role": "M"}]
    assert received == {"classification": 12, "establishment": 2}


def test_bulk_put_group_roles_applies_role_to_selected_groups(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "save_group_auditor_roles",
        lambda _, classification, groups, establishment, role, username: received.update(
            classification=classification,
            groups=groups,
            establishment=establishment,
            role=role,
            username=username,
        )
        or len(groups),
    )

    with authenticated_client(establishment=2, username="t3590") as client:
        response = client.put(
            "/group-classifications/12/groups/bulk/role?connection=OPS_Projetos",
            json={"group_sequences": [31, 32, 33], "role": "E"},
        )

    assert response.status_code == 200
    assert response.json() == {
        "classificationSequence": 12,
        "groupSequences": [31, 32, 33],
        "updatedCount": 3,
        "role": "E",
        "roleName": "Enfermagem",
        "establishment": 2,
    }
    assert received == {
        "classification": 12,
        "groups": [31, 32, 33],
        "establishment": 2,
        "role": "E",
        "username": "t3590",
    }
    assert connection.closed is True


def test_bulk_put_group_roles_returns_not_found_when_any_group_is_inactive(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "save_group_auditor_roles",
        lambda *_: (_ for _ in ()).throw(LookupError("Grupo ativo não encontrado.")),
    )

    with authenticated_client(establishment=2) as client:
        response = client.put(
            "/group-classifications/12/groups/bulk/role?connection=OPS_Projetos",
            json={"group_sequences": [31, 32], "role": "G"},
        )

    assert response.status_code == 404
    assert response.json()["detail"] == "Grupo ativo não encontrado."
    assert connection.closed is True


@pytest.mark.parametrize(
    "payload",
    [
        {"group_sequences": [], "role": "G"},
        {"group_sequences": [31, 31], "role": "G"},
        {"group_sequences": [0], "role": "G"},
        {"group_sequences": [31], "role": "X"},
    ],
)
def test_bulk_put_group_roles_rejects_empty_duplicate_or_invalid_values(payload):
    with authenticated_client(establishment=2) as client:
        response = client.put(
            "/group-classifications/12/groups/bulk/role?connection=OPS_Projetos",
            json=payload,
        )

    assert response.status_code == 422


@pytest.mark.parametrize(
    ("role", "role_name"),
    [("G", "Gestão"), ("E", "Enfermagem"), ("M", "Médica")],
)
def test_put_group_role_saves_role_for_group(monkeypatch, role, role_name):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "save_group_auditor_role",
        lambda _, classification, group, establishment, role, username: received.update(
            classification=classification,
            group=group,
            establishment=establishment,
            role=role,
            username=username,
        )
        or 55,
    )

    with authenticated_client(establishment=2, username="t3590") as client:
        response = client.put(
            "/group-classifications/12/groups/31?connection=OPS_Projetos",
            json={"role": role},
        )

    assert response.status_code == 200
    assert response.json() == {
        "configurationSequence": 55,
        "classificationSequence": 12,
        "groupSequence": 31,
        "role": role,
        "roleName": role_name,
        "configured": True,
        "establishment": 2,
    }
    assert received == {
        "classification": 12,
        "group": 31,
        "establishment": 2,
        "role": role,
        "username": "t3590",
    }


def test_put_group_role_returns_conflict_when_classification_is_not_enabled(
    monkeypatch,
):
    connection = FakeConnection()
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "save_group_auditor_role",
        lambda *_: (_ for _ in ()).throw(
            ValueError("A classificação não está habilitada ou ativa.")
        ),
    )

    with authenticated_client(establishment=2) as client:
        response = client.put(
            "/group-classifications/12/groups/31?connection=OPS_Projetos",
            json={"role": "G"},
        )

    assert response.status_code == 409
    assert response.json()["detail"] == "A classificação não está habilitada ou ativa."


def test_put_group_role_returns_not_found_for_inactive_core_group(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "save_group_auditor_role",
        lambda *_: (_ for _ in ()).throw(
            LookupError("Grupo ativo não encontrado.")
        ),
    )

    with authenticated_client(establishment=2) as client:
        response = client.put(
            "/group-classifications/12/groups/31?connection=OPS_Projetos",
            json={"role": "G"},
        )

    assert response.status_code == 404
    assert response.json()["detail"] == "Grupo ativo não encontrado."


def test_put_group_role_can_inactivate_configuration(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "disable_group_auditor_role",
        lambda _, classification, group, establishment, username: received.update(
            classification=classification,
            group=group,
            establishment=establishment,
            username=username,
        ),
    )

    with authenticated_client(establishment=2, username="t3590") as client:
        response = client.put(
            "/group-classifications/12/groups/31?connection=OPS_Projetos",
            json={"active": False},
        )

    assert response.status_code == 200
    assert response.json() == {
        "classificationSequence": 12,
        "groupSequence": 31,
        "active": False,
        "establishment": 2,
    }
    assert received == {
        "classification": 12,
        "group": 31,
        "establishment": 2,
        "username": "t3590",
    }


def test_put_group_role_returns_not_found_when_no_active_configuration_to_inactivate(
    monkeypatch,
):
    connection = FakeConnection()
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "disable_group_auditor_role",
        lambda *_: (_ for _ in ()).throw(
            LookupError("Configuração ativa do grupo não encontrada.")
        ),
    )

    with authenticated_client(establishment=2) as client:
        response = client.put(
            "/group-classifications/12/groups/31?connection=OPS_Projetos",
            json={"active": False},
        )

    assert response.status_code == 404
    assert response.json()["detail"] == "Configuração ativa do grupo não encontrada."


def test_delete_group_role_removes_only_the_interface_configuration(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "remove_group_auditor_role",
        lambda _, classification, group, establishment: received.update(
            classification=classification,
            group=group,
            establishment=establishment,
        ),
    )

    with authenticated_client(establishment=2) as client:
        response = client.delete(
            "/group-classifications/12/groups/31?connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert response.json() == {
        "removed": True,
        "classificationSequence": 12,
        "groupSequence": 31,
        "establishment": 2,
    }
    assert received == {"classification": 12, "group": 31, "establishment": 2}


def test_delete_group_role_returns_not_found_when_configuration_is_missing(
    monkeypatch,
):
    connection = FakeConnection()
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "remove_group_auditor_role",
        lambda *_: (_ for _ in ()).throw(
            LookupError("Configuração do grupo não encontrada.")
        ),
    )

    with authenticated_client(establishment=2) as client:
        response = client.delete(
            "/group-classifications/12/groups/31?connection=OPS_Projetos"
        )

    assert response.status_code == 404
    assert response.json()["detail"] == "Configuração do grupo não encontrada."


def test_put_group_role_rejects_invalid_role_code():
    with authenticated_client(establishment=2) as client:
        response = client.put(
            "/group-classifications/12/groups/31?connection=OPS_Projetos",
            json={"role": "A"},
        )

    assert response.status_code == 422


def test_put_group_role_requires_a_role_when_active():
    with authenticated_client(establishment=2) as client:
        response = client.put(
            "/group-classifications/12/groups/31?connection=OPS_Projetos",
            json={"active": True},
        )

    assert response.status_code == 422
