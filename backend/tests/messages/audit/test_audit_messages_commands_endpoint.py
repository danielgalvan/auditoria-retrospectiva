from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.main import app
from app.routers.messages.audit import audit_messages_commands as router_module
from app.security.session import require_authenticated_connection

from tests.audit_endpoint_helpers import as_managed_connection


class Cursor:
    def var(self, _):
        output = type("Output", (), {})()
        output.getvalue = lambda: output.value
        return output

    def callproc(self, _, parameters):
        parameters[-1].value = type(
            "Result",
            (),
            {
                "fetchone": lambda _: (
                    "Atendimento encerrado",
                    "T",
                    None,
                    None,
                    "t3590",
                    None,
                    None,
                    "S",
                    None,
                    "S",
                    "",
                    "",
                    "N",
                ),
                "close": lambda _: None,
            },
        )()

    def close(self):
        pass


class Connection:
    def __init__(self):
        self.closed = False

    def cursor(self):
        return Cursor()

    def close(self):
        self.closed = True


def test_received_response_uses_the_logged_user_and_establishment(monkeypatch):
    connection, received = Connection(), {}
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos",
        "username": "t3590",
        "establishment": 1,
    }
    monkeypatch.setattr(router_module, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(router_module, "ensure_audit_route_editable", lambda *_: None)
    monkeypatch.setattr(
        router_module,
        "create_sent_response_for_received_message",
        lambda _, sequence, username, establishment: received.update(
            sequence=sequence, username=username, establishment=establishment
        ),
    )
    try:
        with TestClient(app) as client:
            response = client.post(
                "/audits/9741/messages/received/1365/response?connection=OPS_Projetos"
            )
    finally:
        app.dependency_overrides.clear()
    assert response.status_code == 200
    assert received == {"sequence": 1365, "username": "t3590", "establishment": 1}
    assert connection.closed is True


def test_send_message_returns_conflict_when_it_is_not_pending(monkeypatch):
    connection = Connection()
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos",
        "username": "t3590",
        "establishment": 1,
    }
    monkeypatch.setattr(router_module, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(router_module, "ensure_audit_route_editable", lambda *_: None)
    monkeypatch.setattr(
        router_module,
        "send_audit_message",
        lambda *_: (_ for _ in ()).throw(
            ValueError("Somente mensagens pendentes podem ser enviadas.")
        ),
    )
    try:
        with TestClient(app) as client:
            response = client.post(
                "/audits/9741/messages/sent/1103/send?connection=OPS_Projetos"
            )
    finally:
        app.dependency_overrides.clear()
    assert response.status_code == 409


def test_send_message_returns_the_oracle_flow_result(monkeypatch):
    connection = Connection()
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos",
        "username": "t3590",
        "establishment": 1,
    }
    monkeypatch.setattr(router_module, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(router_module, "ensure_audit_route_editable", lambda *_: None)
    monkeypatch.setattr(
        router_module,
        "send_audit_message",
        lambda *_: {
            "sequence": 1103,
            "transmission_sequence": 105,
            "status": "E",
            "response": "Erro",
        },
    )
    try:
        with TestClient(app) as client:
            response = client.post(
                "/audits/9741/messages/sent/1103/send?connection=OPS_Projetos"
            )
    finally:
        app.dependency_overrides.clear()
    assert response.status_code == 200
    assert response.json()["transmission_sequence"] == 105


def test_message_command_is_rejected_for_a_finalized_audit(monkeypatch):
    connection = Connection()
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos",
        "username": "t3590",
        "establishment": 1,
    }
    monkeypatch.setattr(router_module, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router_module,
        "ensure_audit_route_editable",
        lambda *_: (_ for _ in ()).throw(
            HTTPException(status_code=409, detail="A auditoria não pode ser editada.")
        ),
    )
    try:
        with TestClient(app) as client:
            response = client.post(
                "/audits/9741/messages/received/1365/response?connection=OPS_Projetos"
            )
    finally:
        app.dependency_overrides.clear()
    assert response.status_code == 409
    assert "não pode ser editada" in response.json()["detail"]


def test_update_and_delete_keep_their_value_error_contracts(monkeypatch):
    connection = Connection()
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos",
        "username": "t3590",
        "establishment": 1,
    }
    monkeypatch.setattr(router_module, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(router_module, "ensure_audit_route_editable", lambda *_: None)
    monkeypatch.setattr(
        router_module,
        "update_sent_audit_message",
        lambda *_: (_ for _ in ()).throw(ValueError("Mensagem não pode ser alterada.")),
    )
    monkeypatch.setattr(
        router_module,
        "delete_sent_audit_message",
        lambda *_: (_ for _ in ()).throw(ValueError("Mensagem não encontrada.")),
    )
    try:
        with TestClient(app) as client:
            update = client.put(
                "/audits/9741/messages/sent/1103?connection=OPS_Projetos",
                json={"message": "Teste"},
            )
            delete = client.delete(
                "/audits/9741/messages/sent/1103?connection=OPS_Projetos"
            )
    finally:
        app.dependency_overrides.clear()
    assert update.status_code == 409
    assert delete.status_code == 404


def test_message_command_passes_the_session_username_to_editability(monkeypatch):
    connection, received = Connection(), {}
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos",
        "username": "t3590",
        "establishment": 1,
    }
    monkeypatch.setattr(router_module, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router_module,
        "ensure_audit_route_editable",
        lambda _, audit_number, session: received.update(
            audit_number=audit_number, username=session["username"]
        ),
    )
    monkeypatch.setattr(
        router_module, "create_sent_response_for_received_message", lambda *_: None
    )
    try:
        with TestClient(app) as client:
            response = client.post(
                "/audits/9741/messages/received/1365/response?connection=OPS_Projetos"
            )
    finally:
        app.dependency_overrides.clear()
    assert response.status_code == 200
    assert received == {"audit_number": 9741, "username": "t3590"}


def test_create_sent_message_returns_new_pending_sequence(monkeypatch):
    connection, received = Connection(), {}
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos",
        "username": "t3590",
        "establishment": 4,
    }
    monkeypatch.setattr(router_module, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(router_module, "ensure_audit_route_editable", lambda *_: None)
    monkeypatch.setattr(
        router_module,
        "create_sent_audit_message",
        lambda db_connection, payload, username, establishment: received.update(
            connection=db_connection,
            payload=payload,
            username=username,
            establishment=establishment,
        )
        or 1108,
    )

    try:
        with TestClient(app) as client:
            response = client.post(
                "/audits/9741/messages/sent?connection=OPS_Projetos",
                json={"account_number": 13470, "message": "Solicitação"},
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json()["sequence"] == 1108
    assert response.json()["status"] == "P"
    assert response.json()["message"] == "Solicitação"
    assert received["connection"] is connection
    assert received["payload"]["account_number"] == 13470
    assert received["username"] == "t3590"
    assert received["establishment"] == 4
    assert connection.closed is True


def test_update_sent_message_returns_updated_payload(monkeypatch):
    connection, received = Connection(), {}
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos",
        "username": "t3590",
        "establishment": 1,
    }
    monkeypatch.setattr(router_module, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(router_module, "ensure_audit_route_editable", lambda *_: None)
    monkeypatch.setattr(
        router_module,
        "update_sent_audit_message",
        lambda db_connection, sequence, payload, username: received.update(
            connection=db_connection,
            sequence=sequence,
            payload=payload,
            username=username,
        ),
    )

    try:
        with TestClient(app) as client:
            response = client.put(
                "/audits/9741/messages/sent/1103?connection=OPS_Projetos",
                json={"message": "Mensagem revisada"},
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json()["sequence"] == 1103
    assert response.json()["message"] == "Mensagem revisada"
    assert received["sequence"] == 1103
    assert received["payload"]["message"] == "Mensagem revisada"
    assert received["username"] == "t3590"
    assert connection.closed is True


def test_delete_sent_message_returns_deleted_sequence(monkeypatch):
    connection, received = Connection(), {}
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos",
        "username": "t3590",
        "establishment": 1,
    }
    monkeypatch.setattr(router_module, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(router_module, "ensure_audit_route_editable", lambda *_: None)
    monkeypatch.setattr(
        router_module,
        "delete_sent_audit_message",
        lambda db_connection, sequence: received.update(
            connection=db_connection, sequence=sequence
        ),
    )

    try:
        with TestClient(app) as client:
            response = client.delete(
                "/audits/9741/messages/sent/1103?connection=OPS_Projetos"
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json() == {"deleted": True, "sequence": 1103}
    assert received == {"connection": connection, "sequence": 1103}
    assert connection.closed is True
