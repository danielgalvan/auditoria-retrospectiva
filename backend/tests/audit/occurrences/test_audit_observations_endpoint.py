import pytest
from fastapi.testclient import TestClient
from unittest.mock import Mock

from app.security.session import require_authenticated_connection
from app.main import app
from app.routers.audit.items import audit_observations as observations_router

from tests.audit_endpoint_helpers import as_managed_connection


class FakeConnection:
    def __init__(self, status="Em auditoria"):
        self.closed, self.status = False, status

    def cursor(self):
        return FakeCursor(self.status)

    def close(self):
        self.closed = True

    def commit(self):
        pass

    def rollback(self):
        pass


class FakeCursor:
    def var(self, _type):
        output = type("Output", (), {})()
        output.getvalue = lambda: output.value
        return output

    def callproc(self, name, parameters):
        output = parameters[-1]
        if name.endswith(".OBTER_ATIVO"):
            output.value = type(
                "EmptyBatchResult",
                (),
                {"fetchall": lambda _: [], "close": lambda _: None},
            )()
            return
        read_only = "S" if self.status == "Atendimento encerrado" else "N"
        output.value = type(
            "Result",
            (),
            {
                "fetchone": lambda _: (
                    self.status,
                    "T" if read_only == "S" else "A",
                    None,
                    None,
                    "t3590",
                    None,
                    None,
                    "S",
                    None,
                    read_only,
                    "",
                    "",
                    "N",
                ),
                "close": lambda _: None,
            },
        )()

    def __init__(self, status):
        self.status = status

    def execute(self, *_args, **_kwargs):
        pass

    def close(self):
        pass


@pytest.fixture
def client():
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos",
        "username": "t3590",
    }
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_observations_loads_without_account_filter(client, monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        observations_router, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        observations_router,
        "get_audit_observations",
        lambda _, audit, account: received.update(audit=audit, account=account)
        or {
            "audit": [{"sequence": 1}],
            "account": [],
        },
    )
    response = client.get("/audits/9805/observations?connection=OPS_Projetos")
    assert response.status_code == 200
    assert response.json() == {"audit": [{"sequence": 1}], "account": []}
    assert received == {"audit": 9805, "account": None}
    assert connection.closed is True


def test_observations_create_uses_the_correct_scope(client, monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        observations_router, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        observations_router,
        "create_account_observation",
        lambda _, account, text, user: received.update(
            account=account, text=text, user=user
        )
        or 55,
    )
    response = client.post(
        "/audits/9805/observations/account?nr_seq_conta=13043&connection=OPS_Projetos",
        json={"observation": "Teste"},
    )
    assert response.status_code == 200
    assert response.json() == {"sequence": 55}
    assert received == {"account": 13043, "text": "Teste", "user": "t3590"}
    assert connection.closed is True


@pytest.mark.parametrize(
    ("scope", "scope_value", "action_name"),
    [
        ("audit", 9805, "update_audit_observation"),
        ("account", 13043, "update_account_observation"),
    ],
)
def test_observations_update_uses_the_matching_scope_and_user(
    client, monkeypatch, scope, scope_value, action_name
):
    connection = FakeConnection()
    action = Mock()
    editable_check = Mock()
    monkeypatch.setattr(
        observations_router, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        observations_router, "ensure_audit_route_editable", editable_check
    )
    monkeypatch.setattr(observations_router, action_name, action)

    response = client.put(
        f"/audits/9805/observations/{scope}/73"
        "?nr_seq_conta=13043&connection=OPS_Projetos",
        json={"observation": "Texto revisado"},
    )

    assert response.status_code == 200
    assert response.json() == {"sequence": 73, "updated": True}
    editable_check.assert_called_once_with(
        connection,
        9805,
        {
            "connection": "OPS_Projetos",
            "username": "t3590",
            "audit_access_modes": {},
        },
    )
    action.assert_called_once_with(
        connection, scope_value, 73, "Texto revisado", "t3590"
    )
    assert connection.closed is True


def test_observations_update_maps_missing_record_to_404(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        observations_router, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        observations_router, "ensure_audit_route_editable", lambda *_: None
    )
    monkeypatch.setattr(
        observations_router,
        "update_account_observation",
        lambda *_: (_ for _ in ()).throw(ValueError("Observação não encontrada.")),
    )

    response = client.put(
        "/audits/9805/observations/account/73"
        "?nr_seq_conta=13043&connection=OPS_Projetos",
        json={"observation": "Texto revisado"},
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Observação não encontrada."
    assert connection.closed is True


@pytest.mark.parametrize(
    ("scope", "scope_value", "action_name"),
    [
        ("audit", 9805, "delete_audit_observation"),
        ("account", 13043, "delete_account_observation"),
    ],
)
def test_observations_delete_uses_the_matching_scope_and_sequence(
    client, monkeypatch, scope, scope_value, action_name
):
    connection = FakeConnection()
    action = Mock()
    editable_check = Mock()
    monkeypatch.setattr(
        observations_router, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        observations_router, "ensure_audit_route_editable", editable_check
    )
    monkeypatch.setattr(observations_router, action_name, action)

    response = client.delete(
        f"/audits/9805/observations/{scope}/73"
        "?nr_seq_conta=13043&connection=OPS_Projetos"
    )

    assert response.status_code == 200
    assert response.json() == {"sequence": 73, "deleted": True}
    action.assert_called_once_with(connection, scope_value, 73)
    editable_check.assert_called_once()
    assert connection.closed is True


def test_observations_delete_maps_missing_record_to_404(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        observations_router, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        observations_router, "ensure_audit_route_editable", lambda *_: None
    )
    monkeypatch.setattr(
        observations_router,
        "delete_audit_observation",
        lambda *_: (_ for _ in ()).throw(ValueError("Observação não encontrada.")),
    )

    response = client.delete(
        "/audits/9805/observations/audit/73"
        "?nr_seq_conta=13043&connection=OPS_Projetos"
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Observação não encontrada."
    assert connection.closed is True


def test_observations_update_and_delete_reject_invalid_scope(client):
    update = client.put(
        "/audits/9805/observations/other/1?nr_seq_conta=13043&connection=OPS_Projetos",
        json={"observation": "Teste"},
    )
    delete = client.delete(
        "/audits/9805/observations/other/1?nr_seq_conta=13043&connection=OPS_Projetos"
    )
    assert update.status_code == 422
    assert delete.status_code == 422


def test_observation_changes_are_rejected_for_finalized_audit(client, monkeypatch):
    connection = FakeConnection("Atendimento encerrado")
    monkeypatch.setattr(
        observations_router, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )

    response = client.delete(
        "/audits/9805/observations/audit/1?nr_seq_conta=13043&connection=OPS_Projetos"
    )

    assert response.status_code == 409
    assert "não pode ser editada" in response.json()["detail"]
    assert connection.closed is True
