import pytest
from fastapi.testclient import TestClient

from app.security.session import require_authenticated_connection
from app.main import app
from app.routers import audit_observations as observations_router


class FakeConnection:
    def __init__(self, status="Em auditoria"):
        self.closed, self.status = False, status

    def cursor(self):
        return FakeCursor(self.status)

    def close(self):
        self.closed = True


class FakeCursor:
    def var(self, _type):
        output = type("Output", (), {})()
        output.getvalue = lambda: output.value
        return output

    def callproc(self, _name, parameters):
        output = parameters[-1]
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


def test_observations_loads_audit_and_account_data(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        observations_router, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        observations_router,
        "get_audit_observations",
        lambda _, audit, account: {
            "audit": [{"sequence": 1}],
            "account": [{"sequence": 2}],
        },
    )
    response = client.get(
        "/audits/9805/observations?nr_seq_conta=13043&connection=OPS_Projetos"
    )
    assert response.status_code == 200
    assert response.json() == {"audit": [{"sequence": 1}], "account": [{"sequence": 2}]}
    assert connection.closed is True


def test_observations_create_uses_the_correct_scope(client, monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        observations_router, "get_user_connection", lambda *_: connection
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
        observations_router, "get_user_connection", lambda *_: connection
    )

    response = client.delete(
        "/audits/9805/observations/audit/1?nr_seq_conta=13043&connection=OPS_Projetos"
    )

    assert response.status_code == 409
    assert "não pode ser editada" in response.json()["detail"]
