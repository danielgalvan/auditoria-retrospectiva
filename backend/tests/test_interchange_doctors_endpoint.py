from app.routers import interchange_doctors as router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client


def test_get_catalog_uses_requested_connection_and_closes_it(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "get_user_connection", lambda *args: connection)
    monkeypatch.setattr(
        router,
        "get_interchange_doctor_catalog",
        lambda db: received.update(connection=db) or [{"code": "370", "active": True}],
    )

    with authenticated_client() as client:
        response = client.get("/interchange-doctors?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == [{"code": "370", "active": True}]
    assert received == {"connection": connection}
    assert connection.closed is True


def test_update_saves_authenticated_username_and_records_change(monkeypatch):
    connection = FakeConnection()
    saved = {}
    events = []
    monkeypatch.setattr(router, "get_user_connection", lambda *args: connection)
    monkeypatch.setattr(
        router,
        "save_interchange_doctor",
        lambda *args: saved.update(args=args),
    )
    monkeypatch.setattr(router, "record_audit_event", lambda *args, **kwargs: events.append((args, kwargs)))

    with authenticated_client(username="ana") as client:
        response = client.put(
            "/interchange-doctors/370?connection=OPS_Projetos",
            json={"active": True},
        )

    assert response.status_code == 200
    assert response.json() == {"memberSequence": 370, "active": True}
    assert saved["args"] == (connection, 370, True, "ana")
    assert events[0][1]["category"] == "CHANGE"
    assert events[0][1]["resource_type"] == "INTERCHANGE_DOCTOR"
    assert events[0][1]["resource_id"] == 370
    assert events[0][1]["details"]["new_code"] == "ACTIVE"
    assert connection.closed is True


def test_update_maps_catalog_errors_and_closes_connection(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "save_interchange_doctor",
        lambda *_: (_ for _ in ()).throw(LookupError("Médico não encontrado.")),
    )

    with authenticated_client() as client:
        response = client.put(
            "/interchange-doctors/370?connection=OPS_Projetos",
            json={"active": False},
        )

    assert response.status_code == 404
    assert response.json()["detail"] == "Médico não encontrado."
    assert connection.closed is True


def test_update_maps_invalid_status_to_unprocessable_entity(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "save_interchange_doctor",
        lambda *_: (_ for _ in ()).throw(ValueError("Situação inválida.")),
    )

    with authenticated_client() as client:
        response = client.put(
            "/interchange-doctors/370?connection=OPS_Projetos",
            json={"active": False},
        )

    assert response.status_code == 422
    assert response.json()["detail"] == "Situação inválida."
    assert connection.closed is True


def test_update_rejects_invalid_sequence_and_payload():
    with authenticated_client() as client:
        invalid_sequence = client.put(
            "/interchange-doctors/0?connection=OPS_Projetos",
            json={"active": True},
        )
        invalid_payload = client.put(
            "/interchange-doctors/370?connection=OPS_Projetos",
            json={"active": "sim"},
        )

    assert invalid_sequence.status_code == 422
    assert invalid_payload.status_code == 422
