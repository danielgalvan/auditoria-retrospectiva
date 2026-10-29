from app.routers.admin.catalogs import catalog_filter_preferences as router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client, as_managed_connection



def test_get_uses_authenticated_session_and_closes_database_connection(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "get_catalog_filter_preference",
        lambda db, session, context, classification: received.update(
            db=db,
            session=session,
            context=context,
            classification=classification,
        )
        or {"found": False, "context": context, "filters": None},
    )

    with authenticated_client(username="ana") as client:
        response = client.get(
            "/catalog-filter-preferences/groups"
            "?connection=OPS_Projetos&classification_sequence=10&username=intruso"
        )

    assert response.status_code == 200
    assert received["session"]["username"] == "ana"
    assert received["context"] == "groups"
    assert received["classification"] == 10
    assert connection.closed is True


def test_put_uses_session_user_and_ignores_client_identity(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "save_catalog_filter_preference",
        lambda db, session, context, filters, classification: received.update(
            db=db,
            session=session,
            context=context,
            filters=filters,
            classification=classification,
        )
        or {"saved": True, "context": context, "filters": filters},
    )

    with authenticated_client(username="ana") as client:
        response = client.put(
            "/catalog-filter-preferences/groups"
            "?connection=OPS_Projetos&classification_sequence=10",
            json={"filters": {"search": "ACM"}},
        )

    assert response.status_code == 200
    assert received["session"]["username"] == "ana"
    assert received["filters"] == {"search": "ACM"}
    assert received["classification"] == 10
    assert connection.closed is True


def test_routes_reject_unknown_contexts_and_invalid_payload_fields():
    with authenticated_client() as client:
        unknown_context = client.get(
            "/catalog-filter-preferences/area?connection=OPS_Projetos"
        )
        spoofed_identity = client.put(
            "/catalog-filter-preferences/profiles?connection=OPS_Projetos",
            json={"filters": {}, "username": "intruso"},
        )

    assert unknown_context.status_code == 422
    assert spoofed_identity.status_code == 422


def test_groups_context_requires_classification_and_other_context_rejects_it(
    monkeypatch,
):
    connection = FakeConnection()
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))

    with authenticated_client() as client:
        missing_classification = client.get(
            "/catalog-filter-preferences/groups?connection=OPS_Projetos"
        )
        extra_classification = client.get(
            "/catalog-filter-preferences/profiles"
            "?connection=OPS_Projetos&classification_sequence=10"
        )

    assert missing_classification.status_code == 422
    assert extra_classification.status_code == 422
    assert connection.closed is True


def test_routes_map_missing_session_identity_to_conflict(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "save_catalog_filter_preference",
        lambda *_: (_ for _ in ()).throw(LookupError("Sessão sem usuário.")),
    )

    with authenticated_client(username="") as client:
        response = client.put(
            "/catalog-filter-preferences/profiles?connection=OPS_Projetos",
            json={"filters": {}},
        )

    assert response.status_code == 409
    assert response.json()["detail"] == "Sessão sem usuário."
    assert connection.closed is True
