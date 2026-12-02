import pytest

from app.routers.admin.catalogs import audit_criteria as criteria_router
from tests.audit_endpoint_helpers import (
    FakeConnection,
    as_managed_connection,
    authenticated_client,
)


@pytest.fixture(autouse=True)
def manager_access_from_test_session(monkeypatch):
    monkeypatch.setattr(
        criteria_router,
        "has_management_role",
        lambda session: session.get("profile_role") == "G",
    )


def value_criterion_payload():
    return {
        "name": "Valor calculado abaixo do limite",
        "rule_type": "V",
        "valid_from": "2026-11-01",
        "value_type": "C",
        "operator": "LT",
        "minimum_value": "100.00",
    }


def test_list_criteria_requires_manager_and_uses_session_establishment(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        criteria_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        criteria_router,
        "get_audit_criteria",
        lambda db, establishment: (
            received.update(connection=db, establishment=establishment)
            or [{"sequence": 7, "name": "Regra"}]
        ),
    )

    with authenticated_client(profile_role="G", establishment=12) as client:
        response = client.get("/audit-criteria?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == [{"sequence": 7, "name": "Regra"}]
    assert received == {"connection": connection, "establishment": 12}
    assert connection.closed


def test_non_manager_cannot_list_or_search_criteria(monkeypatch):
    monkeypatch.setattr(
        criteria_router,
        "get_audit_criteria",
        lambda *_: (_ for _ in ()).throw(AssertionError("não deve consultar Oracle")),
    )

    with authenticated_client(profile_role="E") as client:
        list_response = client.get("/audit-criteria?connection=OPS_Projetos")
        search_response = client.get(
            "/audit-criteria/procedures?term=Consulta&connection=OPS_Projetos"
        )

    assert list_response.status_code == 403
    assert search_response.status_code == 403


def test_available_criteria_is_accessible_without_manager_role(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        criteria_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        criteria_router,
        "get_available_audit_criteria",
        lambda db, establishment: [{"sequence": establishment, "name": "Vigente"}],
    )

    with authenticated_client(profile_role="E", establishment=12) as client:
        response = client.get("/audit-criteria/available?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == [{"sequence": 12, "name": "Vigente"}]
    assert connection.closed


def test_search_procedures_validates_term_and_returns_catalog_results(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        criteria_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        criteria_router,
        "search_audit_criterion_procedures",
        lambda db, term: (
            received.update(connection=db, term=term)
            or [{"origin": "T", "code": "10101012"}]
        ),
    )

    with authenticated_client(profile_role="G") as client:
        response = client.get(
            "/audit-criteria/procedures?term=Consulta&connection=OPS_Projetos"
        )
        invalid_response = client.get(
            "/audit-criteria/procedures?term=x&connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert response.json() == [{"origin": "T", "code": "10101012"}]
    assert received == {"connection": connection, "term": "Consulta"}
    assert invalid_response.status_code == 422
    assert connection.closed


def test_create_criterion_saves_with_session_user_and_establishment(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        criteria_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        criteria_router,
        "save_audit_criterion",
        lambda *args: received.update(args=args) or 71,
    )

    with authenticated_client(
        profile_role="G", establishment=12, username="gestor"
    ) as client:
        response = client.post(
            "/audit-criteria?connection=OPS_Projetos", json=value_criterion_payload()
        )

    assert response.status_code == 200
    assert response.json() == {"sequence": 71, "saved": True}
    assert received["args"][:3] == (connection, None, 12)
    assert received["args"][4] == "gestor"
    assert connection.closed


def test_create_maps_invalid_criterion_to_validation_response(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        criteria_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        criteria_router,
        "save_audit_criterion",
        lambda *_: (_ for _ in ()).throw(ValueError("Regra inválida.")),
    )

    with authenticated_client(profile_role="G") as client:
        response = client.post(
            "/audit-criteria?connection=OPS_Projetos", json=value_criterion_payload()
        )

    assert response.status_code == 422
    assert response.json()["detail"] == "Regra inválida."
    assert connection.closed


def test_update_maps_missing_criterion_to_not_found(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        criteria_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        criteria_router,
        "save_audit_criterion",
        lambda *_: (_ for _ in ()).throw(LookupError("Critério não encontrado.")),
    )

    with authenticated_client(profile_role="G") as client:
        response = client.put(
            "/audit-criteria/71?connection=OPS_Projetos",
            json=value_criterion_payload(),
        )

    assert response.status_code == 404
    assert response.json()["detail"] == "Critério não encontrado."
    assert connection.closed


def test_update_criterion_returns_saved_sequence(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        criteria_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        criteria_router,
        "save_audit_criterion",
        lambda *args: received.update(args=args) or args[1],
    )

    with authenticated_client(profile_role="G", establishment=12) as client:
        response = client.put(
            "/audit-criteria/71?connection=OPS_Projetos",
            json=value_criterion_payload(),
        )

    assert response.status_code == 200
    assert response.json() == {"sequence": 71, "saved": True}
    assert received["args"][1:3] == (71, 12)
    assert connection.closed


def test_set_criterion_status_maps_missing_criterion_to_not_found(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        criteria_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        criteria_router,
        "set_audit_criterion_active",
        lambda *_: (_ for _ in ()).throw(ValueError("Critério não encontrado.")),
    )

    with authenticated_client(profile_role="G") as client:
        response = client.put(
            "/audit-criteria/71/status?connection=OPS_Projetos",
            json={"active": False},
        )

    assert response.status_code == 404
    assert response.json()["detail"] == "Critério não encontrado."
    assert connection.closed


def test_set_criterion_status_returns_updated_state(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        criteria_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        criteria_router,
        "set_audit_criterion_active",
        lambda *args: received.update(args=args),
    )

    with authenticated_client(profile_role="G", establishment=12) as client:
        response = client.put(
            "/audit-criteria/71/status?connection=OPS_Projetos",
            json={"active": True},
        )

    assert response.status_code == 200
    assert response.json() == {"sequence": 71, "active": True}
    assert received["args"] == (connection, 71, 12, True, "t3076")
    assert connection.closed
