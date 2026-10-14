from contextlib import contextmanager

from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient

from app.routers.admin.catalogs import interface_configurations as router
from app.security.session import require_authenticated_connection
from app.security.catalog_access import require_profile_catalog_access
from tests.audit_endpoint_helpers import FakeConnection


def _test_app(session=None, deny_management=False):
    test_app = FastAPI()
    test_app.include_router(router.router)
    if session is not None:
        test_app.dependency_overrides[require_authenticated_connection] = lambda: (
            session
        )
        if not deny_management:
            test_app.dependency_overrides[require_profile_catalog_access] = lambda: (
                session
            )
        else:

            def deny_access():
                raise HTTPException(status_code=403, detail="Somente Gestão")

            test_app.dependency_overrides[require_profile_catalog_access] = deny_access
    return test_app


@contextmanager
def authenticated_router_client(*, username="t3076", deny_management=False):
    session = {"connection": "OPS_Projetos", "username": username}
    with TestClient(_test_app(session, deny_management)) as client:
        yield client


def test_get_interface_configurations_returns_service_value_and_closes_connection(
    monkeypatch,
):
    connection = FakeConnection()
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "get_interface_configurations",
        lambda _: {
            "showAuditValues": False,
            "discountQuantityInput": "discounted",
            "roleAssignmentMode": "profile",
            "showProfileSwitcher": True,
        },
    )

    with authenticated_router_client() as client:
        response = client.get("/interface-configurations?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == {
        "showAuditValues": False,
        "discountQuantityInput": "discounted",
        "roleAssignmentMode": "profile",
        "showProfileSwitcher": True,
    }
    assert connection.closed is True


def test_get_interface_configurations_requires_authentication():
    with TestClient(_test_app()) as client:
        response = client.get("/interface-configurations?connection=OPS_Projetos")

    assert response.status_code == 401


def test_save_show_audit_values_calls_service_and_records_event(monkeypatch):
    connection = FakeConnection()
    received = {}
    events = []
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "save_show_audit_values",
        lambda _, enabled, username: (
            received.update(enabled=enabled, username=username)
            or {"showAuditValues": enabled}
        ),
    )
    monkeypatch.setattr(
        router, "record_audit_event", lambda *args, **kwargs: events.append(kwargs)
    )

    with authenticated_router_client(username="t3590") as client:
        response = client.put(
            "/interface-configurations/show-audit-values?connection=OPS_Projetos",
            json={"enabled": False},
        )

    assert response.status_code == 200
    assert response.json() == {"showAuditValues": False}
    assert received == {"enabled": False, "username": "t3590"}
    assert events[0]["action"] == "interface_configuration_changed"
    assert events[0]["resource_id"] == "MOSTRAR_VALORES_AUDITORIA"
    assert connection.closed is True


def test_save_show_audit_values_maps_service_validation_to_422(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "save_show_audit_values",
        lambda *_: (_ for _ in ()).throw(ValueError("Configuração não permitida.")),
    )

    with authenticated_router_client() as client:
        response = client.put(
            "/interface-configurations/show-audit-values?connection=OPS_Projetos",
            json={"enabled": True},
        )

    assert response.status_code == 422
    assert response.json()["detail"] == "Configuração não permitida."
    assert connection.closed is True


def test_save_show_audit_values_requires_catalog_management_permission():
    with authenticated_router_client(deny_management=True) as client:
        response = client.put(
            "/interface-configurations/show-audit-values?connection=OPS_Projetos",
            json={"enabled": True},
        )

    assert response.status_code == 403
    assert response.json()["detail"] == "Somente Gestão"


def test_save_discount_quantity_input_calls_service_and_records_event(monkeypatch):
    connection = FakeConnection()
    received = {}
    events = []
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "save_discount_quantity_input",
        lambda _, mode, username: (
            received.update(mode=mode, username=username)
            or {"discountQuantityInput": mode}
        ),
    )
    monkeypatch.setattr(
        router, "record_audit_event", lambda *args, **kwargs: events.append(kwargs)
    )

    with authenticated_router_client(username="t3590") as client:
        response = client.put(
            "/interface-configurations/discount-quantity-input?connection=OPS_Projetos",
            json={"mode": "released"},
        )

    assert response.status_code == 200
    assert response.json() == {"discountQuantityInput": "released"}
    assert received == {"mode": "released", "username": "t3590"}
    assert events[0]["action"] == "interface_configuration_changed"
    assert events[0]["resource_id"] == "QUANTIDADE_GLOSA_INFORMADA"
    assert events[0]["details"] == {"mode": "released"}
    assert connection.closed is True


def test_save_discount_quantity_input_maps_service_validation_to_422(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "save_discount_quantity_input",
        lambda *_: (_ for _ in ()).throw(ValueError("Valor inválido para a configuração.")),
    )

    with authenticated_router_client() as client:
        response = client.put(
            "/interface-configurations/discount-quantity-input?connection=OPS_Projetos",
            json={"mode": "released"},
        )

    assert response.status_code == 422
    assert response.json()["detail"] == "Valor inválido para a configuração."
    assert connection.closed is True


def test_save_discount_quantity_input_rejects_unknown_mode():
    with authenticated_router_client() as client:
        response = client.put(
            "/interface-configurations/discount-quantity-input?connection=OPS_Projetos",
            json={"mode": "unknown"},
        )

    assert response.status_code == 422


def test_save_role_assignment_mode_records_user_configuration(monkeypatch):
    connection = FakeConnection()
    received = {}
    events = []
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "save_role_assignment_mode",
        lambda _, mode, username: received.update(mode=mode, username=username)
        or {"roleAssignmentMode": mode},
    )
    monkeypatch.setattr(
        router, "record_audit_event", lambda *args, **kwargs: events.append(kwargs)
    )

    with authenticated_router_client(username="t3590") as client:
        response = client.put(
            "/interface-configurations/role-assignment-mode?connection=OPS_Projetos",
            json={"mode": "user"},
        )

    assert response.status_code == 200
    assert response.json() == {"roleAssignmentMode": "user"}
    assert received == {"mode": "user", "username": "t3590"}
    assert events[0]["resource_id"] == "PAPEL_DEFINIDO_POR"
    assert connection.closed is True


def test_save_role_assignment_mode_maps_service_validation_to_422(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "save_role_assignment_mode",
        lambda *_: (_ for _ in ()).throw(ValueError("Modo inválido")),
    )

    with authenticated_router_client() as client:
        response = client.put(
            "/interface-configurations/role-assignment-mode?connection=OPS_Projetos",
            json={"mode": "user"},
        )

    assert response.status_code == 422
    assert response.json()["detail"] == "Modo inválido"
    assert connection.closed is True


def test_save_show_profile_switcher_records_visibility_configuration(monkeypatch):
    connection = FakeConnection()
    received = {}
    events = []
    monkeypatch.setattr(router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        router,
        "save_show_profile_switcher",
        lambda _, enabled, username: received.update(enabled=enabled, username=username)
        or {"showProfileSwitcher": enabled},
    )
    monkeypatch.setattr(
        router, "record_audit_event", lambda *args, **kwargs: events.append(kwargs)
    )

    with authenticated_router_client(username="t3590") as client:
        response = client.put(
            "/interface-configurations/show-profile-switcher?connection=OPS_Projetos",
            json={"enabled": False},
        )

    assert response.status_code == 200
    assert response.json() == {"showProfileSwitcher": False}
    assert received == {"enabled": False, "username": "t3590"}
    assert events[0]["resource_id"] == "MOSTRAR_TROCA_PERFIL"
    assert connection.closed is True
