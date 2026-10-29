from fastapi.testclient import TestClient

from app.security.session import require_authenticated_connection
from app.main import app
from app.routers.audit.workflow import audit_workflow as workflow_router
from app.routers.audit.workflow import audit_editability as editability_router

from tests.audit_endpoint_helpers import as_managed_connection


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
    monkeypatch.setattr(
        editability_router, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        editability_router,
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


def test_reopening_an_audit_clears_the_previous_start_decision():
    session = {
        "connection": "OPS_Projetos",
        "username": "t3590",
        "audit_start_analysis_decisions": {"9812": "declined", "9813": "started"},
    }
    app.dependency_overrides[require_authenticated_connection] = lambda: session

    try:
        with TestClient(app) as client:
            response = client.delete(
                "/audits/9812/start-analysis-decision?connection=OPS_Projetos"
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 204
    assert session["audit_start_analysis_decisions"] == {"9813": "started"}


def test_user_can_undo_own_finalization_even_without_current_responsibility(
    monkeypatch,
):
    connection = FakeConnection()
    session = {"connection": "OPS_Projetos", "username": "t3590", "establishment": 1}
    app.dependency_overrides[require_authenticated_connection] = lambda: session
    monkeypatch.setattr(workflow_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        workflow_router,
        "get_audit_editability",
        lambda *_args: {"finalizedGroupSequence": 8772, "finalizedGroupNumber": 61},
    )
    called = {}
    monkeypatch.setattr(
        workflow_router,
        "undo_finalize_audit",
        lambda *args: called.update(args=args),
    )
    monkeypatch.setattr(
        workflow_router, "get_audit_list_data", lambda *_args, **_kwargs: []
    )

    try:
        with TestClient(app) as client:
            response = client.post(
                "/audits/9855/undo-finalize-analysis?connection=OPS_Projetos"
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert called["args"] == (connection, 9855, 8772, 61, "t3590", 1)
