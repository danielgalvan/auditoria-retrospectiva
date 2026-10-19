import pytest

from app.routers.admin.catalogs import occurrences as router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client


def test_get_catalog_uses_session_connection_and_closes_it(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "get_occurrence_catalog",
        lambda db: received.update(connection=db)
        or [{"sequence": 119, "occurrenceType": "A", "enabled": True}],
    )

    with authenticated_client() as client:
        response = client.get("/occurrence-catalogs?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == [
        {"sequence": 119, "occurrenceType": "A", "enabled": True}
    ]
    assert received == {"connection": connection}
    assert connection.closed is True


def test_save_configuration_records_audit_event_and_closes_connection(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "save_occurrence_configuration",
        lambda *args: received.update(save_args=args),
    )
    monkeypatch.setattr(
        router,
        "record_audit_event",
        lambda *args, **kwargs: received.update(event=kwargs),
    )

    with authenticated_client(username="ana") as client:
        response = client.put(
            "/occurrence-catalogs/119?connection=OPS_Projetos",
            json={"occurrence_type": "A", "enabled": True},
        )

    assert response.status_code == 200
    assert response.json() == {
        "sequence": 119,
        "occurrenceType": "A",
        "enabled": True,
    }
    assert received["save_args"] == (connection, 119, "A", True, "ana")
    assert received["event"]["action"] == "occurrence_catalog_changed"
    assert received["event"]["details"] == {"occurrence_type": "A", "enabled": True}
    assert connection.closed is True


@pytest.mark.parametrize(
    ("error", "expected_status"),
    [
        (LookupError("Ocorrência ativa não encontrada."), 404),
        (ValueError("Selecione um tipo válido."), 422),
    ],
)
def test_save_maps_business_errors_and_closes_connection(
    monkeypatch, error, expected_status
):
    connection = FakeConnection()
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "save_occurrence_configuration",
        lambda *_: (_ for _ in ()).throw(error),
    )

    with authenticated_client() as client:
        response = client.put(
            "/occurrence-catalogs/119?connection=OPS_Projetos",
            json={"occurrence_type": "A", "enabled": True},
        )

    assert response.status_code == expected_status
    assert response.json()["detail"] == str(error)
    assert connection.closed is True


@pytest.mark.parametrize(
    ("path", "payload"),
    [
        ("/occurrence-catalogs/0?connection=OPS_Projetos", {"occurrence_type": "A", "enabled": True}),
        ("/occurrence-catalogs/119?connection=OPS_Projetos", {"occurrence_type": "X", "enabled": True}),
        ("/occurrence-catalogs/119?connection=OPS_Projetos", {"occurrence_type": "A", "enabled": "sim"}),
        ("/occurrence-catalogs/119?connection=OPS_Projetos", {"enabled": True}),
    ],
)
def test_save_rejects_invalid_path_or_payload(path, payload):
    with authenticated_client() as client:
        response = client.put(path, json=payload)

    assert response.status_code == 422
