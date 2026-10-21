from app.routers.audit.items import audit_occurrences as occurrences_router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client


def test_get_occurrences_materializes_the_selected_account(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        occurrences_router, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        occurrences_router, "get_audit_editability", lambda *_: {"responsibleGroup": 61}
    )
    monkeypatch.setattr(
        occurrences_router,
        "activate_audit_occurrences",
        lambda _, analysis, account, group, username, procedure, material, participant: received.update(
            analysis=analysis,
            account=account,
            group=group,
            username=username,
            procedure=procedure,
            material=material,
            participant=participant,
        ),
    )
    monkeypatch.setattr(
        occurrences_router,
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


def test_get_occurrence_observation_rematerializes_the_selected_item_before_reading(monkeypatch):
    connection = FakeConnection()
    activation = {}
    received = {}
    monkeypatch.setattr(
        occurrences_router, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        occurrences_router, "get_audit_editability", lambda *_: {"responsibleGroup": 61}
    )
    monkeypatch.setattr(
        occurrences_router,
        "activate_audit_occurrences",
        lambda _, analysis, account, group, username, procedure, material, participant: activation.update(
            analysis=analysis,
            account=account,
            group=group,
            username=username,
            procedure=procedure,
            material=material,
            participant=participant,
        ),
    )
    monkeypatch.setattr(
        occurrences_router,
        "get_audit_occurrence_observation",
        lambda _, analysis, account, occurrence: received.update(
            analysis=analysis, account=account, occurrence=occurrence
        )
        or {"observation": "Observação", "clientDocumentation": "Documento"},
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
    monkeypatch.setattr(
        occurrences_router, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        occurrences_router, "get_audit_editability", lambda *_: {"responsibleGroup": 61}
    )
    monkeypatch.setattr(occurrences_router, "activate_audit_occurrences", lambda *_: None)
    monkeypatch.setattr(
        occurrences_router, "get_audit_occurrence_observation", lambda *_: None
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
    monkeypatch.setattr(
        occurrences_router, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        occurrences_router, "ensure_audit_route_editable", lambda *_: None
    )
    monkeypatch.setattr(
        occurrences_router,
        "update_audit_occurrence_status",
        lambda _, occurrence, active, username, analysis: received.update(
            occurrence=occurrence, active=active, username=username, analysis=analysis
        ),
    )
    monkeypatch.setattr(
        occurrences_router,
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
    monkeypatch.setattr(
        occurrences_router, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        occurrences_router, "ensure_audit_route_editable", lambda *_: None
    )
    monkeypatch.setattr(
        occurrences_router, "get_audit_editability", lambda *_: {"responsibleGroup": 61}
    )
    monkeypatch.setattr(
        occurrences_router,
        "gloss_audit_occurrence",
        lambda _, *args: received.update(args=args),
    )
    monkeypatch.setattr(occurrences_router, "get_audit_occurrences", lambda *_: [])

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
    monkeypatch.setattr(
        occurrences_router, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        occurrences_router, "ensure_audit_route_editable", lambda *_: None
    )
    monkeypatch.setattr(
        occurrences_router, "get_audit_editability", lambda *_: {"responsibleGroup": 61}
    )
    monkeypatch.setattr(
        occurrences_router,
        "release_audit_occurrence",
        lambda _, *args: received.update(args=args) or 2606,
    )
    monkeypatch.setattr(occurrences_router, "get_audit_occurrences", lambda *_: [])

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
    monkeypatch.setattr(
        occurrences_router, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        occurrences_router, "get_audit_editability", lambda *_: {"responsibleGroup": 61}
    )
    monkeypatch.setattr(
        occurrences_router,
        "activate_audit_occurrences",
        lambda _, analysis, account, group, username, procedure, material, participant: received.update(
            procedure=procedure, material=material, participant=participant
        ),
    )
    monkeypatch.setattr(occurrences_router, "get_audit_occurrences", lambda *_: [])

    with authenticated_client() as client:
        response = client.get(
            "/audits/1726/occurrences?nr_seq_conta=1992&nr_seq_conta_proc=62442"
            "&nr_seq_proc_partic=990&connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert received == {"procedure": 62442, "material": None, "participant": 990}
