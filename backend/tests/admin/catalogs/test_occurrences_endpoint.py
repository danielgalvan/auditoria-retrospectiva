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


def test_get_rule_filters_uses_session_connection_and_closes_it(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "get_occurrence_rule_filters",
        lambda db, occurrence_sequence, rule_sequence: received.update(
            connection=db,
            occurrence_sequence=occurrence_sequence,
            rule_sequence=rule_sequence,
        )
        or [{"sequence": 9001, "type": "Material"}],
    )

    with authenticated_client() as client:
        response = client.get(
            "/occurrence-catalogs/119/rules/804/filters?connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert response.json() == [{"sequence": 9001, "type": "Material"}]
    assert received == {
        "connection": connection,
        "occurrence_sequence": 119,
        "rule_sequence": 804,
    }
    assert connection.closed is True


def test_get_filter_items_uses_selected_occurrence_rule_and_filter(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "get_occurrence_filter_items",
        lambda db, occurrence_sequence, rule_sequence, filter_sequence: received.update(
            connection=db,
            occurrence_sequence=occurrence_sequence,
            rule_sequence=rule_sequence,
            filter_sequence=filter_sequence,
        )
        or [{"sequence": 1, "type": "P", "procedureCode": "40302571"}],
    )

    response = router.get_occurrence_filter_items_route(
        119,
        804,
        9001,
        "OPS_Projetos",
        {"connection": "OPS_Projetos", "username": "t3076"},
    )

    assert response == [{"sequence": 1, "type": "P", "procedureCode": "40302571"}]
    assert received == {
        "connection": connection,
        "occurrence_sequence": 119,
        "rule_sequence": 804,
        "filter_sequence": 9001,
    }
    assert connection.closed is True
    assert any(
        route.path == "/occurrence-catalogs/{occurrence_sequence}/rules/{rule_sequence}/filters/{filter_sequence}/items"
        and "GET" in route.methods
        for route in router.router.routes
    )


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
