import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.routers.audit.workflow import audit_workflow
from app.security.auditor_roles import require_audit_edit_access
from app.security.session import require_authenticated_connection
from app.services.audit.pending_issues.pending_issue_rules import (
    PendingIssuesPreventFinalization,
)

from tests.audit_endpoint_helpers import as_managed_connection


class FakeConnection:
    def __init__(self):
        self.closed = False

    def close(self):
        self.closed = True


@pytest.fixture(autouse=True)
def clear_dependency_overrides():
    app.dependency_overrides.clear()
    yield
    app.dependency_overrides.clear()


def _configure_request(monkeypatch, session, connection, editability):
    app.dependency_overrides[require_authenticated_connection] = lambda: session
    app.dependency_overrides[require_audit_edit_access] = lambda: session
    monkeypatch.setattr(
        audit_workflow, "managed_user_connection", as_managed_connection(lambda *_args: connection)
    )
    monkeypatch.setattr(
        audit_workflow,
        "get_audit_editability",
        lambda *_args: editability,
    )


@pytest.mark.parametrize(
    ("refreshed_rows", "expected_audit"),
    [
        ([{"nrSeqAnalise": 9855, "status": "Finalizada"}], {"nrSeqAnalise": 9855, "status": "Finalizada"}),
        ([], None),
    ],
)
def test_finalize_analysis_authorized_responsible_user(
    monkeypatch, refreshed_rows, expected_audit
):
    connection = FakeConnection()
    session = {
        "connection": "OPS_Projetos",
        "username": "  t3590 ",
        "establishment": "4",
        "audit_start_analysis_decisions": {"9855": "started", "9000": "declined"},
    }
    editability = {
        "auditGroupSequence": 8772,
        "responsibleGroup": "61",
        "responsibleUsername": "T3590",
        "isResponsible": True,
        "isFinalized": True,
    }
    _configure_request(monkeypatch, session, connection, editability)
    finalize_call = {}
    monkeypatch.setattr(
        audit_workflow,
        "finalize_audit",
        lambda *args: finalize_call.update(args=args) or "Análise finalizada",
    )
    monkeypatch.setattr(
        audit_workflow, "get_audit_list_data", lambda *_args, **_kwargs: refreshed_rows
    )

    with TestClient(app) as client:
        response = client.post(
            "/audits/9855/finalize-analysis?connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert response.json() == {
        "message": "Análise finalizada",
        "audit": expected_audit,
        "processCompleted": True,
    }
    assert finalize_call["args"] == (connection, 9855, 61, "t3590", 4)
    assert session["audit_start_analysis_decisions"] == {"9000": "declined"}
    assert connection.closed is True


def test_finalize_analysis_does_not_require_loaded_billing_items(monkeypatch):
    connection = FakeConnection()
    session = {"connection": "OPS_Projetos", "username": "t3590", "establishment": "4"}
    editability = {
        "auditGroupSequence": 8772,
        "responsibleGroup": "61",
        "responsibleUsername": "t3590",
        "isResponsible": True,
        "isFinalized": False,
    }
    _configure_request(monkeypatch, session, connection, editability)
    finalize_call = {}
    monkeypatch.setattr(
        audit_workflow,
        "finalize_audit",
        lambda *args: finalize_call.update(args=args) or "Análise finalizada",
    )
    monkeypatch.setattr(audit_workflow, "get_audit_list_data", lambda *_args, **_kwargs: [])

    with TestClient(app) as client:
        response = client.post("/audits/9855/finalize-analysis?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json()["processCompleted"] is False
    assert finalize_call["args"] == (connection, 9855, 61, "t3590", 4)
    assert connection.closed is True


def test_finalize_analysis_returns_conflict_when_pending_issues_exist(monkeypatch):
    connection = FakeConnection()
    session = {"connection": "OPS_Projetos", "username": "t3590", "establishment": "4"}
    editability = {
        "auditGroupSequence": 8772,
        "responsibleGroup": "61",
        "responsibleUsername": "t3590",
        "isResponsible": True,
    }
    _configure_request(monkeypatch, session, connection, editability)
    monkeypatch.setattr(
        audit_workflow,
        "finalize_audit",
        lambda *_args: (_ for _ in ()).throw(PendingIssuesPreventFinalization(2)),
    )

    with TestClient(app) as client:
        response = client.post(
            "/audits/9855/finalize-analysis?connection=OPS_Projetos"
        )

    assert response.status_code == 409
    assert (
        response.json()["detail"]
        == "Resolva as 2 pendências antes de finalizar a análise."
    )
    assert connection.closed is True


@pytest.mark.parametrize(
    "editability",
    [
        {"auditGroupSequence": None, "responsibleUsername": "t3590", "isResponsible": True},
        {"auditGroupSequence": 8772, "responsibleUsername": "outro", "isResponsible": False},
    ],
)
def test_finalize_analysis_rejects_missing_group_or_different_responsible_user(
    monkeypatch, editability
):
    connection = FakeConnection()
    session = {
        "connection": "OPS_Projetos",
        "username": "t3590",
        "audit_billing_transaction_ids": {"9855": 3153},
    }
    _configure_request(monkeypatch, session, connection, editability)
    monkeypatch.setattr(
        audit_workflow,
        "finalize_audit",
        lambda *_args: pytest.fail("não deveria finalizar sem autorização"),
    )

    with TestClient(app) as client:
        response = client.post(
            "/audits/9855/finalize-analysis?connection=OPS_Projetos"
        )

    assert response.status_code == 403
    assert response.json()["detail"] == (
        "Somente o auditor responsável pode finalizar esta análise."
    )
    assert connection.closed is True


@pytest.mark.parametrize("failure_stage", ["editability", "finalize", "refresh"])
def test_finalize_analysis_translates_oracle_errors_to_502(monkeypatch, failure_stage):
    connection = FakeConnection()
    session = {
        "connection": "OPS_Projetos",
        "username": "t3590",
        "audit_billing_transaction_ids": {"9855": 3153},
    }
    editability = {
        "auditGroupSequence": 8772,
        "responsibleGroup": 61,
        "responsibleUsername": "t3590",
        "isResponsible": True,
    }
    _configure_request(monkeypatch, session, connection, editability)
    if failure_stage == "editability":
        monkeypatch.setattr(
            audit_workflow,
            "get_audit_editability",
            lambda *_args: (_ for _ in ()).throw(RuntimeError("edição indisponível")),
        )
    elif failure_stage == "finalize":
        monkeypatch.setattr(
            audit_workflow,
            "finalize_audit",
            lambda *_args: (_ for _ in ()).throw(
                RuntimeError("ORA-00942: tabela ou visualização inexistente")
            ),
        )
    else:
        monkeypatch.setattr(audit_workflow, "finalize_audit", lambda *_args: "OK")
        monkeypatch.setattr(
            audit_workflow,
            "get_audit_list_data",
            lambda *_args, **_kwargs: (_ for _ in ()).throw(
                RuntimeError("falha ao atualizar lista")
            ),
        )

    with TestClient(app) as client:
        response = client.post(
            "/audits/9855/finalize-analysis?connection=OPS_Projetos"
        )

    assert response.status_code == 502
    assert response.json()["detail"] == (
        "Não foi possível finalizar a análise. Tente novamente; se o problema persistir, "
        "acione o suporte."
    )
    assert "ORA-" not in response.json()["detail"]
    assert connection.closed is True


@pytest.mark.parametrize(
    "editability",
    [
        {},
        {"finalizedGroupSequence": 8772},
        {"finalizedGroupNumber": 61},
    ],
)
def test_undo_finalize_rejects_when_user_has_no_complete_finalization(
    monkeypatch, editability
):
    connection = FakeConnection()
    session = {"connection": "OPS_Projetos", "username": "t3590"}
    _configure_request(monkeypatch, session, connection, editability)
    monkeypatch.setattr(
        audit_workflow,
        "undo_finalize_audit",
        lambda *_args: pytest.fail("não deveria desfazer uma finalização inexistente"),
    )

    with TestClient(app) as client:
        response = client.post(
            "/audits/9855/undo-finalize-analysis?connection=OPS_Projetos"
        )

    assert response.status_code == 403
    assert response.json()["detail"] == (
        "Você não possui uma finalização desta auditoria para desfazer."
    )
    assert connection.closed is True


def test_undo_finalize_returns_refreshed_audit_and_uses_default_establishment(
    monkeypatch,
):
    connection = FakeConnection()
    session = {"connection": "OPS_Projetos", "username": "t3590"}
    editability = {"finalizedGroupSequence": 8772, "finalizedGroupNumber": 61}
    _configure_request(monkeypatch, session, connection, editability)
    undo_call = {}
    monkeypatch.setattr(
        audit_workflow,
        "undo_finalize_audit",
        lambda *args: undo_call.update(args=args),
    )
    refreshed_audit = {"nrSeqAnalise": 9855, "status": "Em auditoria"}
    monkeypatch.setattr(
        audit_workflow,
        "get_audit_list_data",
        lambda *_args, **_kwargs: [refreshed_audit],
    )

    with TestClient(app) as client:
        response = client.post(
            "/audits/9855/undo-finalize-analysis?connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert response.json() == {"audit": refreshed_audit}
    assert undo_call["args"] == (connection, 9855, 8772, 61, "t3590", 1)
    assert connection.closed is True


@pytest.mark.parametrize("failure_stage", ["editability", "undo", "refresh"])
def test_undo_finalize_translates_oracle_errors_to_502(monkeypatch, failure_stage):
    connection = FakeConnection()
    session = {"connection": "OPS_Projetos", "username": "t3590"}
    editability = {"finalizedGroupSequence": 8772, "finalizedGroupNumber": 61}
    _configure_request(monkeypatch, session, connection, editability)
    if failure_stage == "editability":
        monkeypatch.setattr(
            audit_workflow,
            "get_audit_editability",
            lambda *_args: (_ for _ in ()).throw(RuntimeError("edição indisponível")),
        )
    elif failure_stage == "undo":
        monkeypatch.setattr(
            audit_workflow,
            "undo_finalize_audit",
            lambda *_args: (_ for _ in ()).throw(RuntimeError("falha ao desfazer")),
        )
    else:
        monkeypatch.setattr(audit_workflow, "undo_finalize_audit", lambda *_args: None)
        monkeypatch.setattr(
            audit_workflow,
            "get_audit_list_data",
            lambda *_args, **_kwargs: (_ for _ in ()).throw(
                RuntimeError("falha ao atualizar lista")
            ),
        )

    with TestClient(app) as client:
        response = client.post(
            "/audits/9855/undo-finalize-analysis?connection=OPS_Projetos"
        )

    assert response.status_code == 502
    assert response.json()["detail"] == (
        "Não foi possível desfazer a finalização. Atualize a análise e tente novamente."
    )
    assert connection.closed is True
