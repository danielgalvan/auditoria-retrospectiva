from fastapi.testclient import TestClient

from app.auth import require_authenticated_connection
from app.main import app
from app.routers import audits as audits_router


class FakeConnection:
    def __init__(self):
        self.closed = False

    def close(self):
        self.closed = True


def test_editability_endpoint_passes_session_username_to_service(monkeypatch):
    connection = FakeConnection()
    received = {}
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos",
        "username": "t3590",
    }
    monkeypatch.setattr(audits_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audits_router,
        "get_audit_editability",
        lambda db_connection, audit_number, username, start_analysis_decision: received.update(
            connection=db_connection,
            audit_number=audit_number,
            username=username,
            start_analysis_decision=start_analysis_decision,
        )
        or {
            "status": "Em auditoria",
            "statusCode": "A",
            "readOnly": True,
            "reasonCode": "USER_NOT_RESPONSIBLE",
            "message": "Você não é o responsável por esta análise e não pode editá-la.",
            "requiresStartConfirmation": False,
        },
    )

    try:
        with TestClient(app) as client:
            response = client.get("/audits/9812/editability?connection=OPS_Projetos")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json()["reasonCode"] == "USER_NOT_RESPONSIBLE"
    assert received == {
        "connection": connection,
        "audit_number": 9812,
        "username": "t3590",
        "start_analysis_decision": "",
    }
    assert connection.closed is True


def test_start_analysis_decision_is_saved_in_the_authenticated_session(monkeypatch):
    connection = FakeConnection()
    session = {"connection": "OPS_Projetos", "username": "t3590"}
    received = []
    app.dependency_overrides[require_authenticated_connection] = lambda: session
    monkeypatch.setattr(audits_router, "get_user_connection", lambda *_: connection)

    def get_editability(_connection, _audit_number, _username, decision=None):
        received.append(decision)
        return {
            "status": "Aguardando auditoria",
            "statusCode": "P",
            "readOnly": decision == "declined",
            "reasonCode": "ANALYSIS_NOT_STARTED" if decision == "declined" else "",
            "message": "A análise não foi iniciada e está disponível somente para consulta." if decision == "declined" else "",
            "requiresStartConfirmation": True,
        }

    monkeypatch.setattr(audits_router, "get_audit_editability", get_editability)

    try:
        with TestClient(app) as client:
            response = client.post(
                "/audits/9812/start-analysis-decision?connection=OPS_Projetos&decision=declined"
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json()["readOnly"] is True
    assert session["audit_start_analysis_decisions"] == {"9812": "declined"}
    assert received == [None, "declined"]
