import pytest

from app.routers.audit.items import audit_occurrences_queries as query_router
from app.routers.audit.items import audit_occurrences_actions as actions_router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client, as_managed_connection



def test_get_occurrences_materializes_the_selected_account(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(query_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        query_router, "get_audit_editability", lambda *_: {"responsibleGroup": 61}
    )
    monkeypatch.setattr(
        query_router,
        "activate_audit_occurrences",
        lambda _, analysis, account, group, username, procedure, material, participant: (
            received.update(
                analysis=analysis,
                account=account,
                group=group,
                username=username,
                procedure=procedure,
                material=material,
                participant=participant,
            )
        ),
    )
    monkeypatch.setattr(
        query_router,
        "get_audit_occurrences",
        lambda *_: [{"status": "Pendente", "description": "Teste"}],
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/1726/occurrences?nr_seq_conta=1992&connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert received == {
        "analysis": 1726,
        "account": 1992,
        "group": 61,
        "username": "t3076",
        "procedure": None,
        "material": None,
        "participant": None,
    }


def test_get_occurrence_observation_rematerializes_the_selected_item_before_reading(
    monkeypatch,
):
    connection = FakeConnection()
    activation = {}
    received = {}
    monkeypatch.setattr(query_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        query_router, "get_audit_editability", lambda *_: {"responsibleGroup": 61}
    )
    monkeypatch.setattr(
        query_router,
        "activate_audit_occurrences",
        lambda _, analysis, account, group, username, procedure, material, participant: (
            activation.update(
                analysis=analysis,
                account=account,
                group=group,
                username=username,
                procedure=procedure,
                material=material,
                participant=participant,
            )
        ),
    )
    monkeypatch.setattr(
        query_router,
        "get_audit_occurrence_observation",
        lambda _, analysis, account, occurrence: (
            received.update(analysis=analysis, account=account, occurrence=occurrence)
            or {"observation": "Observação", "clientDocumentation": "Documento"}
        ),
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/1726/occurrences/58914/observation"
            "?nr_seq_conta=1992&nr_seq_conta_proc=62442&connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert response.json() == {
        "observation": "Observação",
        "clientDocumentation": "Documento",
    }
    assert activation == {
        "analysis": 1726,
        "account": 1992,
        "group": 61,
        "username": "t3076",
        "procedure": 62442,
        "material": None,
        "participant": None,
    }
    assert received == {"analysis": 1726, "account": 1992, "occurrence": 58914}
    assert connection.closed is True


def test_get_occurrence_observation_returns_404_for_an_unrelated_record(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(query_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        query_router, "get_audit_editability", lambda *_: {"responsibleGroup": 61}
    )
    monkeypatch.setattr(query_router, "activate_audit_occurrences", lambda *_: None)
    monkeypatch.setattr(
        query_router, "get_audit_occurrence_observation", lambda *_: None
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/1726/occurrences/58914/observation"
            "?nr_seq_conta=1992&connection=OPS_Projetos"
        )

    assert response.status_code == 404
    assert connection.closed is True


def test_update_occurrence_status_returns_refreshed_rows(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(actions_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(actions_router, "ensure_audit_route_editable", lambda *_: None)
    monkeypatch.setattr(
        actions_router,
        "update_audit_occurrence_status",
        lambda _, occurrence, active, username, analysis: received.update(
            occurrence=occurrence, active=active, username=username, analysis=analysis
        ),
    )
    monkeypatch.setattr(
        actions_router,
        "get_audit_occurrences",
        lambda *_: [{"id": "81", "active": False}],
    )

    with authenticated_client() as client:
        response = client.patch(
            "/audits/1726/occurrences/81?nr_seq_conta=1992&connection=OPS_Projetos",
            json={"active": False},
        )

    assert response.status_code == 200
    assert response.json() == {"occurrences": [{"id": "81", "active": False}]}
    assert received == {
        "occurrence": 81,
        "active": False,
        "username": "t3076",
        "analysis": 1726,
    }


def test_gloss_occurrence_executes_the_oracle_workflow_with_item_context(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(actions_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(actions_router, "ensure_audit_route_editable", lambda *_: None)
    monkeypatch.setattr(
        actions_router, "get_audit_editability", lambda *_: {"responsibleGroup": 61}
    )
    monkeypatch.setattr(
        actions_router,
        "gloss_audit_occurrence",
        lambda _, *args: received.update(args=args),
    )
    monkeypatch.setattr(actions_router, "get_audit_occurrences", lambda *_: [])

    with authenticated_client(establishment=1) as client:
        response = client.post(
            "/audits/9885/occurrences/1/gloss?nr_seq_conta=13528&connection=OPS_Projetos",
            json={
                "nr_seq_mot_liberacao": 27,
                "ds_parecer": "Parecer da auditoria",
                "nr_seq_conta_proc": 62801,
            },
        )

    assert response.status_code == 200
    assert received["args"] == (
        9885,
        13528,
        61,
        1,
        27,
        "Parecer da auditoria",
        62801,
        None,
        None,
        1,
        "t3076",
    )


def test_release_occurrence_executes_the_tasy_release_workflow(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(actions_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(actions_router, "ensure_audit_route_editable", lambda *_: None)
    monkeypatch.setattr(
        actions_router, "get_audit_editability", lambda *_: {"responsibleGroup": 61}
    )
    monkeypatch.setattr(
        actions_router,
        "release_audit_occurrence",
        lambda _, *args: received.update(args=args) or 2606,
    )
    monkeypatch.setattr(actions_router, "get_audit_occurrences", lambda *_: [])

    with authenticated_client(establishment=1) as client:
        response = client.post(
            "/audits/9885/occurrences/4/release?nr_seq_conta=13528&connection=OPS_Projetos",
            json={
                "nr_seq_mot_liberacao": 38,
                "ds_parecer": "Observação de liberação",
                "nr_id_transacao": 2606,
                "nr_seq_conta_proc": 62801,
            },
        )

    assert response.status_code == 200
    assert response.json()["transactionId"] == 2606
    assert received["args"] == (
        9885,
        13528,
        61,
        4,
        38,
        "Observação de liberação",
        2606,
        62801,
        None,
        None,
        1,
        "t3076",
    )


def test_get_occurrences_preserves_parent_procedure_for_participant(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(query_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        query_router, "get_audit_editability", lambda *_: {"responsibleGroup": 61}
    )
    monkeypatch.setattr(
        query_router,
        "activate_audit_occurrences",
        lambda _, analysis, account, group, username, procedure, material, participant: (
            received.update(
                procedure=procedure, material=material, participant=participant
            )
        ),
    )
    monkeypatch.setattr(query_router, "get_audit_occurrences", lambda *_: [])
    monkeypatch.setattr(
        query_router, "get_advance_audit_billing_context", lambda *_: None
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/1726/occurrences?nr_seq_conta=1992&nr_seq_conta_proc=62442"
            "&nr_seq_proc_partic=990&connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert response.json() == {"occurrences": [], "advanceAudit": None}
    assert received == {"procedure": 62442, "material": None, "participant": 990}


def test_get_item_opinions_requires_one_item_and_closes_connection(monkeypatch):
    connection = FakeConnection()
    received = []
    monkeypatch.setattr(query_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        query_router,
        "get_audit_item_opinions",
        lambda *args: received.append(args[1:]) or [{"opinion": "Parecer do item"}],
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/3702/billing-items/opinions?connection=OPS_Projetos&nr_seq_conta_proc=36975"
        )

    assert response.status_code == 200
    assert response.json() == {"opinions": [{"opinion": "Parecer do item"}]}
    assert received == [(3702, 36975, None, None)]
    assert connection.closed


def test_get_item_opinions_rejects_missing_or_multiple_item_identifiers(monkeypatch):
    monkeypatch.setattr(
        query_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: (_ for _ in ()).throw(AssertionError("Não deve conectar"))),
    )

    with authenticated_client() as client:
        missing = client.get(
            "/audits/3702/billing-items/opinions?connection=OPS_Projetos"
        )
        multiple = client.get(
            "/audits/3702/billing-items/opinions?connection=OPS_Projetos&nr_seq_conta_proc=36975&nr_seq_conta_mat=540"
        )

    assert missing.status_code == 422
    assert multiple.status_code == 422


@pytest.mark.parametrize(
    ("item_parameter", "item_sequence"),
    [
        ("nr_seq_conta_proc", 62442),
        ("nr_seq_conta_mat", 71003),
        ("nr_seq_proc_partic", 990),
    ],
)
def test_get_item_history_passes_only_the_selected_item_context(
    monkeypatch, item_parameter, item_sequence
):
    connection = FakeConnection()
    received = []
    monkeypatch.setattr(query_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        query_router,
        "get_audit_item_history",
        lambda *args: received.append(args[1:]) or [{"historyType": "Glosa"}],
    )

    with authenticated_client() as client:
        response = client.get(
            f"/audits/3702/billing-items/history?connection=OPS_Projetos"
            f"&{item_parameter}={item_sequence}"
        )

    assert response.status_code == 200
    assert response.json() == {"history": [{"historyType": "Glosa"}]}
    expected_references = {
        "nr_seq_conta_proc": None,
        "nr_seq_conta_mat": None,
        "nr_seq_proc_partic": None,
    }
    expected_references[item_parameter] = item_sequence
    assert received == [(3702, *expected_references.values())]
    assert connection.closed


def test_get_item_history_rejects_missing_or_multiple_item_references(monkeypatch):
    monkeypatch.setattr(
        query_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: (_ for _ in ()).throw(AssertionError("Não deve conectar"))),
    )

    with authenticated_client() as client:
        missing = client.get(
            "/audits/3702/billing-items/history?connection=OPS_Projetos"
        )
        multiple = client.get(
            "/audits/3702/billing-items/history?connection=OPS_Projetos"
            "&nr_seq_conta_proc=62442&nr_seq_conta_mat=71003"
        )

    assert missing.status_code == 422
    assert multiple.status_code == 422


def test_get_account_opinions_uses_only_account_reference(monkeypatch):
    connection = FakeConnection()
    received = []
    monkeypatch.setattr(query_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        query_router,
        "get_audit_account_opinions",
        lambda *args: received.append(args[1:]) or [{"opinion": "Parecer da conta"}],
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/3702/accounts/5546/opinions?connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert response.json() == {"opinions": [{"opinion": "Parecer da conta"}]}
    assert received == [(3702, 5546)]
    assert connection.closed
