import pytest
from fastapi.testclient import TestClient

from app.auth import require_authenticated_connection
from app.main import app
from app.routers import audit_messages as audit_model


class FakeConnection:
    def __init__(self, status="Em auditoria"):
        self.closed = False
        self.status = status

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
        output.value = type("Result", (), {"fetchone": lambda _: (self.status, "T" if read_only == "S" else "A", None, None, "t3590", None, None, "S", None, read_only, "", "", "N"), "close": lambda _: None})()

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
        "establishment": 1,
    }
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_respond_to_received_message_uses_the_logged_user_and_establishment(client, monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audit_model,
        "create_sent_response_for_received_message",
        lambda _, sequence, username, establishment: received.update(
            sequence=sequence, username=username, establishment=establishment
        ),
    )

    response = client.post("/audits/9741/messages/received/1365/response?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == {"received_sequence": 1365, "created": True}
    assert received == {"sequence": 1365, "username": "t3590", "establishment": 1}
    assert connection.closed is True


def test_send_message_returns_the_result_of_the_oracle_flow(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audit_model,
        "send_audit_message",
        lambda _, sequence, username, establishment: {
            "sequence": sequence,
            "transmission_sequence": 105,
            "status": "E",
            "response": "Erro: rota inativa",
        },
    )

    response = client.post("/audits/9741/messages/sent/1103/send?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json()["transmission_sequence"] == 105
    assert response.json()["status"] == "E"
    assert connection.closed is True


def test_send_message_returns_conflict_when_it_is_not_pending(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audit_model,
        "send_audit_message",
        lambda *_: (_ for _ in ()).throw(ValueError("Somente mensagens pendentes podem ser enviadas.")),
    )

    response = client.post("/audits/9741/messages/sent/1103/send?connection=OPS_Projetos")

    assert response.status_code == 409
    assert response.json()["detail"] == "Somente mensagens pendentes podem ser enviadas."
    assert connection.closed is True


def test_message_changes_are_rejected_for_finalized_audit(client, monkeypatch):
    connection = FakeConnection("Atendimento encerrado")
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)

    response = client.post("/audits/9741/messages/received/1365/response?connection=OPS_Projetos")

    assert response.status_code == 409
    assert "não pode ser editada" in response.json()["detail"]


def test_message_write_passes_session_username_to_editability_check(client, monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audit_model,
        "ensure_audit_editable",
        lambda _, audit_number, username, start_analysis_decision: received.update(
            audit_number=audit_number,
            username=username,
            start_analysis_decision=start_analysis_decision,
        ),
    )
    monkeypatch.setattr(
        audit_model,
        "create_sent_response_for_received_message",
        lambda *_: None,
    )

    response = client.post("/audits/9741/messages/received/1365/response?connection=OPS_Projetos")

    assert response.status_code == 200
    assert received == {
        "audit_number": 9741,
        "username": "t3590",
        "start_analysis_decision": "",
    }


def test_get_message_logs_returns_sent_and_received_logs(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audit_model,
        "get_sent_audit_message_logs",
        lambda _, sequence: [{"sequence": 104, "logs": [{"content": f"Envio {sequence}"}]}],
    )
    monkeypatch.setattr(
        audit_model,
        "get_received_audit_message_logs",
        lambda _, sequence: [{"sequence": 77, "logs": [{"content": f"Recebimento {sequence}"}]}],
    )

    sent_response = client.get("/audits/9741/messages/sent/1104/logs?connection=OPS_Projetos")
    received_response = client.get("/audits/9741/messages/received/1365/logs?connection=OPS_Projetos")

    assert sent_response.status_code == 200
    assert sent_response.json()[0]["logs"][0]["content"] == "Envio 1104"
    assert received_response.status_code == 200
    assert received_response.json()[0]["logs"][0]["content"] == "Recebimento 1365"
