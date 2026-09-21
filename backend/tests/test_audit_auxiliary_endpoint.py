from app.routers import audit_auxiliary as auxiliary_router
from app.routers import audit_context as context_router
from app.routers import responsible_groups as groups_router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client


def test_get_audit_technical_details_returns_data(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(context_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        context_router,
        "get_audit_technical_data",
        lambda *_: {"auditNumber": 8338, "amountPresented": "R$ 1.811,06"},
    )

    with authenticated_client() as client:
        response = client.get("/audits/8338/technical-data?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json()["amountPresented"] == "R$ 1.811,06"


def test_get_analysis_timing_returns_oracle_context(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(context_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        context_router,
        "get_audit_analysis_timing",
        lambda *_: {"currentGroup": "Grupo técnico", "totalAnalysisTime": "02:10"},
    )

    with authenticated_client() as client:
        response = client.get("/audits/8338/analysis-timing?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json()["currentGroup"] == "Grupo técnico"


def test_get_authorizations_uses_the_selected_guide(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(auxiliary_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        auxiliary_router,
        "get_audit_authorizations",
        lambda _, guide: received.update(guide=guide) or [{"guideNumber": "330"}],
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/9795/authorizations?nr_seq_guia=330&connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert received == {"guide": 330}


def test_get_discount_reasons_uses_session_establishment(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(auxiliary_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        auxiliary_router,
        "get_audit_discount_reasons",
        lambda _, establishment, motive_type="N": received.update(
            establishment=establishment, motive_type=motive_type
        )
        or [{"id": "7", "description": "Motivo", "opinion": "Parecer"}],
    )

    with authenticated_client(establishment=1) as client:
        response = client.get("/audits/discount-reasons?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json()[0]["opinion"] == "Parecer"
    assert received == {"establishment": 1, "motive_type": "N"}


def test_get_discount_reasons_accepts_the_liberation_motive_type(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(auxiliary_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        auxiliary_router,
        "get_audit_discount_reasons",
        lambda _, __, motive_type="N": received.update(motive_type=motive_type) or [],
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/discount-reasons?connection=OPS_Projetos&ie_tipo_motivo=S"
        )

    assert response.status_code == 200
    assert received == {"motive_type": "S"}


def test_get_authorizations_resolves_the_guide_from_account(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(auxiliary_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(auxiliary_router, "get_account_guide_number", lambda *_: 330)
    monkeypatch.setattr(
        auxiliary_router,
        "get_audit_authorizations",
        lambda _, guide: [{"guideNumber": str(guide)}],
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/9795/authorizations?nr_seq_conta=12890&connection=OPS_Projetos"
        )

    assert response.json() == [{"guideNumber": "330"}]


def test_get_occurrences_materializes_the_selected_account(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(auxiliary_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        auxiliary_router, "get_audit_editability", lambda *_: {"responsibleGroup": 61}
    )
    monkeypatch.setattr(
        auxiliary_router,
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
        auxiliary_router,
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


def test_update_occurrence_status_uses_oracle_action_and_returns_refreshed_rows(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(auxiliary_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(auxiliary_router, "ensure_audit_route_editable", lambda *_: None)
    monkeypatch.setattr(
        auxiliary_router,
        "update_audit_occurrence_status",
        lambda _, occurrence, active, username, analysis: received.update(
            occurrence=occurrence, active=active, username=username, analysis=analysis
        ),
    )
    monkeypatch.setattr(
        auxiliary_router,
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
    assert received == {"occurrence": 81, "active": False, "username": "t3076", "analysis": 1726}


def test_gloss_occurrence_executes_the_oracle_workflow_with_item_context(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(auxiliary_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(auxiliary_router, "ensure_audit_route_editable", lambda *_: None)
    monkeypatch.setattr(
        auxiliary_router, "get_audit_editability", lambda *_: {"responsibleGroup": 61}
    )
    monkeypatch.setattr(
        auxiliary_router,
        "gloss_audit_occurrence",
        lambda _, *args: received.update(args=args),
    )
    monkeypatch.setattr(auxiliary_router, "get_audit_occurrences", lambda *_: [])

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
    monkeypatch.setattr(auxiliary_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(auxiliary_router, "ensure_audit_route_editable", lambda *_: None)
    monkeypatch.setattr(
        auxiliary_router, "get_audit_editability", lambda *_: {"responsibleGroup": 61}
    )
    monkeypatch.setattr(
        auxiliary_router,
        "release_audit_occurrence",
        lambda _, *args: received.update(args=args) or 2606,
    )
    monkeypatch.setattr(auxiliary_router, "get_audit_occurrences", lambda *_: [])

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


def test_get_occurrences_preserves_the_parent_procedure_for_a_participant(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(auxiliary_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        auxiliary_router, "get_audit_editability", lambda *_: {"responsibleGroup": 61}
    )
    monkeypatch.setattr(
        auxiliary_router,
        "activate_audit_occurrences",
        lambda _, analysis, account, group, username, procedure, material, participant: received.update(
            procedure=procedure, material=material, participant=participant
        ),
    )
    monkeypatch.setattr(auxiliary_router, "get_audit_occurrences", lambda *_: [])

    with authenticated_client() as client:
        response = client.get(
            "/audits/1726/occurrences?nr_seq_conta=1992&nr_seq_conta_proc=62442"
            "&nr_seq_proc_partic=990&connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert received == {"procedure": 62442, "material": None, "participant": 990}


def test_get_protocol_uses_the_selected_protocol(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(auxiliary_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        auxiliary_router,
        "get_audit_protocol",
        lambda _, protocol: {"protocolNumber": str(protocol), "provider": "Prestador"},
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/9795/protocol?nr_seq_protocolo=1527&connection=OPS_Projetos"
        )

    assert response.json() == {"protocolNumber": "1527", "provider": "Prestador"}


def test_get_audit_responsible_groups_uses_the_session_establishment(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(groups_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        groups_router,
        "get_responsible_groups",
        lambda _, establishment: [{"id": 151, "name": f"Grupo {establishment}"}],
    )

    with authenticated_client(establishment=1) as client:
        response = client.get("/audits/responsible-groups?connection=OPS_Projetos")

    assert response.json() == [{"id": 151, "name": "Grupo 1"}]
