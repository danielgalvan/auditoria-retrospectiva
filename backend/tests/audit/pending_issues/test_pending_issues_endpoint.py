from app.services.audit.pending_issues.pending_issues_data import PendingIssueDataError
from app.routers.audit.items import audit_pending_issues as pending_router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client, as_managed_connection



def test_list_pending_issues_returns_all_statuses_for_all_auditors(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(pending_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        pending_router,
        "get_audit_editability",
        lambda *_: {
            "readOnly": True,
            "statusCode": "A",
            "reasonCode": "USER_NOT_RESPONSIBLE",
            "isFinalized": False,
        },
    )
    monkeypatch.setattr(
        pending_router,
        "get_pending_issues",
        lambda *_: [{"id": "1", "title": "Pendente", "resolved": False}],
    )

    with authenticated_client() as client:
        response = client.get("/audits/9885/pending-issues?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == {
        "items": [{"id": "1", "title": "Pendente", "resolved": False}],
        "isFinalized": False,
    }
    assert connection.closed


def test_create_pending_issue_accepts_both_item_types_and_records_user(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(pending_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        pending_router,
        "get_audit_editability",
        lambda *_: {"statusCode": "A", "readOnly": True, "reasonCode": "USER_NOT_RESPONSIBLE"},
    )
    monkeypatch.setattr(
        pending_router,
        "create_pending_issue",
        lambda _, *args: received.update(args=args) or 812,
    )
    monkeypatch.setattr(pending_router, "record_audit_event", lambda *_args, **_kwargs: None)

    with authenticated_client() as client:
        response = client.post(
            "/audits/9885/pending-issues?nr_seq_conta=13470&connection=OPS_Projetos",
            json={
                "nr_seq_conta_mat": 71003,
                "titulo": "Revisar material",
                "texto": "Conferir a quantidade apresentada.",
            },
        )

    assert response.status_code == 201
    assert response.json() == {"id": 812, "created": True}
    assert received["args"] == (
        9885,
        13470,
        None,
        71003,
        None,
        "Revisar material",
        "Conferir a quantidade apresentada.",
        "t3076",
    )
    assert connection.closed


def test_create_pending_issue_maps_oracle_item_origin_validation(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(pending_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(pending_router, "get_audit_editability", lambda *_: {"statusCode": "A"})
    monkeypatch.setattr(
        pending_router,
        "create_pending_issue",
        lambda *_args: (_ for _ in ()).throw(
            PendingIssueDataError(
                "O item precisa ser identificado como procedimento ou material.", 422
            )
        ),
    )

    with authenticated_client() as client:
        response = client.post(
            "/audits/9885/pending-issues?nr_seq_conta=13470&connection=OPS_Projetos",
            json={"titulo": "Título", "texto": "Texto"},
        )

    assert response.status_code == 422
    assert "procedimento ou material" in response.json()["detail"]
    assert connection.closed


def test_finalized_audit_blocks_any_pending_issue_change(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(pending_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        pending_router,
        "get_audit_editability",
        lambda *_: {"statusCode": "T", "isFinalized": True},
    )

    with authenticated_client() as client:
        response = client.patch(
            "/audits/9885/pending-issues/4/resolution?connection=OPS_Projetos",
            json={"resolvida": False},
        )

    assert response.status_code == 409
    assert "finalizada" in response.json()["detail"]
    assert connection.closed


def test_all_auditors_with_audit_access_can_manage_pending_issues(monkeypatch):
    connection = FakeConnection()
    calls = []
    monkeypatch.setattr(pending_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        pending_router,
        "get_audit_editability",
        lambda *_: {"statusCode": "A", "readOnly": True, "reasonCode": "USER_NOT_RESPONSIBLE"},
    )
    monkeypatch.setattr(
        pending_router,
        "update_pending_issue",
        lambda *args: calls.append(("update", args)),
    )
    monkeypatch.setattr(
        pending_router,
        "set_pending_issue_resolved",
        lambda *args: calls.append(("resolution", args)),
    )
    monkeypatch.setattr(
        pending_router,
        "delete_pending_issue",
        lambda *args: calls.append(("delete", args)),
    )
    monkeypatch.setattr(pending_router, "record_audit_event", lambda *_args, **_kwargs: None)

    with authenticated_client() as client:
        updated = client.put(
            "/audits/9885/pending-issues/12?connection=OPS_Projetos",
            json={"titulo": "Atualizada", "texto": "Descrição revisada."},
        )
        resolved = client.patch(
            "/audits/9885/pending-issues/12/resolution?connection=OPS_Projetos",
            json={"resolvida": True},
        )
        deleted = client.delete(
            "/audits/9885/pending-issues/12?connection=OPS_Projetos"
        )

    assert updated.status_code == 200
    assert resolved.status_code == 200
    assert deleted.status_code == 204
    assert [action for action, _args in calls] == ["update", "resolution", "delete"]
    assert calls[0][1][-1] == "t3076"
    assert calls[1][1][-1] == "t3076"
    assert calls[2][1][-1] == "t3076"
    assert connection.closed
