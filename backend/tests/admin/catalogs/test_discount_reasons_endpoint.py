from app.routers.admin.catalogs import discount_reasons as router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client, as_managed_connection



def test_get_catalog_uses_session_establishment_and_requested_type(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "get_discount_reason_catalog",
        lambda db, establishment, motive_type: received.update(
            connection=db, establishment=establishment, motive_type=motive_type
        )
        or [{"sequence": 7, "active": False}],
    )

    with authenticated_client(establishment=9) as client:
        response = client.get("/discount-reason-catalogs/S?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == [{"sequence": 7, "active": False}]
    assert received == {
        "connection": connection,
        "establishment": 9,
        "motive_type": "S",
    }
    assert connection.closed is True


def test_update_individual_reports_whether_opinion_was_sent(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "save_discount_reason",
        lambda *args: received.update(args=args),
    )

    with authenticated_client(establishment=4, username="ana") as client:
        response = client.put(
            "/discount-reason-catalogs/N/17?connection=OPS_Projetos",
            json={"active": True, "requires_opinion": False, "opinion": "Parecer"},
        )

    assert response.status_code == 200
    assert response.json() == {
        "sequence": 17,
        "active": True,
        "requiresOpinion": False,
        "opinionUpdated": True,
    }
    assert received["args"][1:] == (4, "N", 17, True, False, "ana", "Parecer", True)
    assert connection.closed is True


def test_update_individual_maps_business_errors_and_closes_connection(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "save_discount_reason",
        lambda *_: (_ for _ in ()).throw(LookupError("Motivo indisponível.")),
    )

    with authenticated_client() as client:
        response = client.put(
            "/discount-reason-catalogs/N/17?connection=OPS_Projetos",
            json={"active": True, "requires_opinion": False},
        )

    assert response.status_code == 404
    assert response.json()["detail"] == "Motivo indisponível."
    assert connection.closed is True


def test_bulk_update_returns_number_updated_and_maps_missing_motives(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "save_discount_reason_bulk",
        lambda *args: received.update(args=args) or 2,
    )

    with authenticated_client(username="ana") as client:
        response = client.put(
            "/discount-reason-catalogs/N/bulk?connection=OPS_Projetos",
            json={"motive_sequences": [17, 18], "active": True},
        )

    assert response.status_code == 200
    assert response.json() == {"updatedCount": 2}
    assert received["args"][1:] == (1, "N", [17, 18], True, None, "ana")
    assert connection.closed is True


def test_bulk_business_errors_and_invalid_payloads_are_rejected(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "save_discount_reason_bulk",
        lambda *_: (_ for _ in ()).throw(ValueError("Alteração inválida.")),
    )

    with authenticated_client() as client:
        invalid_type = client.get("/discount-reason-catalogs/X?connection=OPS_Projetos")
        no_changes = client.put(
            "/discount-reason-catalogs/N/bulk?connection=OPS_Projetos",
            json={"motive_sequences": [17]},
        )
        duplicate_sequences = client.put(
            "/discount-reason-catalogs/N/bulk?connection=OPS_Projetos",
            json={"motive_sequences": [17, 17], "active": True},
        )
        business_error = client.put(
            "/discount-reason-catalogs/N/bulk?connection=OPS_Projetos",
            json={"motive_sequences": [17], "active": True},
        )

    assert invalid_type.status_code == 422
    assert no_changes.status_code == 422
    assert duplicate_sequences.status_code == 422
    assert business_error.status_code == 422
    assert business_error.json()["detail"] == "Alteração inválida."
    assert connection.closed is True
