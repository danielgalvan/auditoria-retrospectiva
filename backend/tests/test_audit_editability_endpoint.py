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


def test_starting_analysis_calls_oracle_interface_and_caches_technical_return(monkeypatch):
    connection = FakeConnection()
    session = {"connection": "OPS_Projetos", "username": "t3590"}
    app.dependency_overrides[require_authenticated_connection] = lambda: session
    monkeypatch.setattr(audits_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audits_router,
        "get_audit_editability",
        lambda *_args: {
            "status": "Aguardando auditoria",
            "statusCode": "P",
            "responsibleGroup": 61,
            "responsibleUsername": "",
            "readOnly": False,
            "requiresStartConfirmation": True,
        },
    )
    called = {}
    monkeypatch.setattr(
        audits_router,
        "assume_audit",
        lambda db_connection, audit_number, group_number, username: called.update(
            connection=db_connection,
            audit_number=audit_number,
            group_number=group_number,
            username=username,
        ) or {"description": "", "returnType": "S"},
    )
    refreshed_audit = {"nrSeqAnalise": 9885, "status": "Em auditoria", "responsible": "t3590"}
    monkeypatch.setattr(
        audits_router,
        "get_audit_list_data",
        lambda db_connection, nr_seq_analise, current_username: (
            [refreshed_audit]
            if db_connection is connection
            and nr_seq_analise == 9885
            and current_username == "t3590"
            else []
        ),
    )

    try:
        with TestClient(app) as client:
            response = client.post(
                "/audits/9885/start-analysis-decision?connection=OPS_Projetos&decision=started"
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert called == {
        "connection": connection,
        "audit_number": 9885,
        "group_number": 61,
        "username": "t3590",
    }
    assert session["audit_assumption_results"] == {
        "9885": {"description": "", "returnType": "S"}
    }
    assert response.json()["audit"] == refreshed_audit


def test_responsible_auditor_can_release_own_assumption(monkeypatch):
    connection = FakeConnection()
    session = {"connection": "OPS_Projetos", "username": "t3590", "establishment": 1}
    app.dependency_overrides[require_authenticated_connection] = lambda: session
    monkeypatch.setattr(audits_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audits_router,
        "get_audit_editability",
        lambda *_args: {"auditGroupSequence": 8772, "responsibleUsername": "t3590"},
    )
    called = {}
    monkeypatch.setattr(
        audits_router,
        "release_audit",
        lambda db_connection, audit_group_sequence, username, audit_number, establishment: called.update(
            connection=db_connection,
            audit_group_sequence=audit_group_sequence,
            username=username,
            audit_number=audit_number,
            establishment=establishment,
        ),
    )
    monkeypatch.setattr(
        audits_router,
        "get_audit_list_data",
        lambda *_args, **_kwargs: [{"nrSeqAnalise": 9855, "responsible": "—"}],
    )

    try:
        with TestClient(app) as client:
            response = client.delete("/audits/9855/assumption?connection=OPS_Projetos")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert called == {
        "connection": connection,
        "audit_group_sequence": 8772,
        "username": "t3590",
        "audit_number": 9855,
        "establishment": 1,
    }


def test_user_can_undo_own_finalization_even_without_current_responsibility(monkeypatch):
    connection = FakeConnection()
    session = {"connection": "OPS_Projetos", "username": "t3590", "establishment": 1}
    app.dependency_overrides[require_authenticated_connection] = lambda: session
    monkeypatch.setattr(audits_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audits_router,
        "get_audit_editability",
        lambda *_args: {"finalizedGroupSequence": 8772, "finalizedGroupNumber": 61},
    )
    called = {}
    monkeypatch.setattr(
        audits_router,
        "undo_finalize_audit",
        lambda *args: called.update(args=args),
    )
    monkeypatch.setattr(audits_router, "get_audit_list_data", lambda *_args, **_kwargs: [])

    try:
        with TestClient(app) as client:
            response = client.post("/audits/9855/undo-finalize-analysis?connection=OPS_Projetos")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert called["args"] == (connection, 9855, 8772, 61, "t3590", 1)
