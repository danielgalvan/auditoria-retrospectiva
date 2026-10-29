from app.routers.admin.catalogs import group_classifications as router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client, as_managed_connection



def test_catalog_endpoint_uses_establishment_from_authenticated_session(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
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
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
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
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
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
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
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
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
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
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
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
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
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
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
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
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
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
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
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
