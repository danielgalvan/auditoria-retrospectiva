from contextlib import contextmanager

import pytest
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient

from app.routers.admin.catalogs import interface_configurations as router
from app.security.session import require_authenticated_connection
from app.security.catalog_access import require_profile_catalog_access
from tests.audit_endpoint_helpers import FakeConnection, as_managed_connection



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
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "get_interface_configurations",
        lambda _: {
            "showAuditValues": False,
            "discountQuantityInput": "discounted",
            "showProfileSwitcher": True,
        },
    )

    with authenticated_router_client() as client:
        response = client.get("/interface-configurations?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == {
        "showAuditValues": False,
        "discountQuantityInput": "discounted",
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
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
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
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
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
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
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
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "save_discount_quantity_input",
        lambda *_: (_ for _ in ()).throw(
            ValueError("Valor inválido para a configuração.")
        ),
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


def test_save_show_profile_switcher_records_visibility_configuration(monkeypatch):
    connection = FakeConnection()
    received = {}
    events = []
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "save_show_profile_switcher",
        lambda _, enabled, username: (
            received.update(enabled=enabled, username=username)
            or {"showProfileSwitcher": enabled}
        ),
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


def test_get_honoraria_revenue_groups_returns_catalog_and_closes_connection(
    monkeypatch,
):
    connection = FakeConnection()
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "get_honoraria_revenue_groups",
        lambda _: [{"id": "62", "description": "Honorários médicos"}],
    )

    with authenticated_router_client() as client:
        response = client.get(
            "/interface-configurations/honoraria-revenue-groups?connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert response.json() == {
        "items": [{"id": "62", "description": "Honorários médicos"}]
    }
    assert connection.closed


def test_save_honoraria_expense_type_records_global_configuration(monkeypatch):
    connection = FakeConnection()
    received = []
    events = []
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "save_honoraria_expense_type",
        lambda *args: received.append(args) or {"honorariaExpenseTypeId": "62"},
    )
    monkeypatch.setattr(
        router, "record_audit_event", lambda *args, **kwargs: events.append(kwargs)
    )

    with authenticated_router_client(username="t3590") as client:
        response = client.put(
            "/interface-configurations/honoraria-expense-type?connection=OPS_Projetos",
            json={"revenue_group_id": 62},
        )

    assert response.status_code == 200
    assert response.json() == {"honorariaExpenseTypeId": "62"}
    assert received[0][1:] == (62, "t3590")
    assert events[0]["resource_id"] == "GRUPO_RECEITA_HONORARIOS"
    assert events[0]["details"] == {"revenue_group_id": 62}
    assert connection.closed


def test_save_honoraria_expense_type_maps_invalid_group_and_requires_management(
    monkeypatch,
):
    connection = FakeConnection()
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "save_honoraria_expense_type",
        lambda *_: (_ for _ in ()).throw(ValueError("Grupo de receita inválido.")),
    )

    with authenticated_router_client() as client:
        invalid = client.put(
            "/interface-configurations/honoraria-expense-type?connection=OPS_Projetos",
            json={"revenue_group_id": 62},
        )
    assert invalid.status_code == 422
    assert invalid.json()["detail"] == "Grupo de receita inválido."
    assert connection.closed

    with authenticated_router_client(deny_management=True) as client:
        forbidden = client.put(
            "/interface-configurations/honoraria-expense-type?connection=OPS_Projetos",
            json={"revenue_group_id": 62},
        )
    assert forbidden.status_code == 403


@pytest.mark.parametrize(
    ("endpoint", "field", "motive_type", "resource_id"),
    [
        (
            "default-release-motive",
            "defaultReleaseMotiveId",
            "S",
            "MOTIVO_PADRAO_LIBERACAO_ITEM",
        ),
        (
            "default-glosa-motive",
            "defaultGlosaMotiveId",
            "N",
            "MOTIVO_PADRAO_GLOSA_ITEM",
        ),
    ],
)
def test_save_default_motive_validates_reason_type_and_records_configuration(
    monkeypatch, endpoint, field, motive_type, resource_id
):
    connection = FakeConnection()
    reasons = []
    saves = []
    events = []
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "get_audit_discount_reasons",
        lambda *args, **kwargs: (
            reasons.append((args, kwargs))
            or [{"id": "1602", "requiresOpinion": False, "opinion": None}]
        ),
    )
    monkeypatch.setattr(
        router,
        "save_default_release_motive"
        if motive_type == "S"
        else "save_default_glosa_motive",
        lambda *args: saves.append(args) or {field: "1602"},
    )
    monkeypatch.setattr(
        router, "record_audit_event", lambda *args, **kwargs: events.append(kwargs)
    )

    with authenticated_router_client(username="t3590") as client:
        response = client.put(
            f"/interface-configurations/{endpoint}?connection=OPS_Projetos",
            json={"motive_id": 1602},
        )

    assert response.status_code == 200
    assert response.json() == {field: "1602"}
    assert reasons[0][1] == {"motive_type": motive_type}
    assert saves[0][1:] == (1602, "t3590")
    assert events[0]["resource_id"] == resource_id
    assert connection.closed


@pytest.mark.parametrize(
    ("reason", "expected"),
    [
        (None, "O motivo padrão precisa estar ativo e habilitado para liberação."),
        (
            {"id": "1602", "requiresOpinion": True, "opinion": "  "},
            "O motivo exige parecer, mas não possui parecer padrão cadastrado.",
        ),
    ],
)
def test_save_default_release_motive_rejects_unavailable_or_incomplete_reason(
    monkeypatch, reason, expected
):
    connection = FakeConnection()
    saved = []
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "get_audit_discount_reasons",
        lambda *_args, **_kwargs: [reason] if reason else [],
    )
    monkeypatch.setattr(
        router, "save_default_release_motive", lambda *args: saved.append(args)
    )

    with authenticated_router_client() as client:
        response = client.put(
            "/interface-configurations/default-release-motive?connection=OPS_Projetos",
            json={"motive_id": 1602},
        )

    assert response.status_code == 422
    assert response.json()["detail"] == expected
    assert saved == []
    assert connection.closed


def test_save_default_motive_maps_service_validation_to_422(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "get_audit_discount_reasons",
        lambda *_args, **_kwargs: [
            {"id": "1602", "requiresOpinion": False, "opinion": None}
        ],
    )
    monkeypatch.setattr(
        router,
        "save_default_release_motive",
        lambda *_: (_ for _ in ()).throw(ValueError("Motivo inválido.")),
    )

    with authenticated_router_client() as client:
        response = client.put(
            "/interface-configurations/default-release-motive?connection=OPS_Projetos",
            json={"motive_id": 1602},
        )

    assert response.status_code == 422
    assert response.json()["detail"] == "Motivo inválido."
    assert connection.closed
