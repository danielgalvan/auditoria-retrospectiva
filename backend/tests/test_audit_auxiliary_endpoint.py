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
        auxiliary_router,
        "activate_audit_occurrences",
        lambda _, analysis, account, username: received.update(
            analysis=analysis, account=account, username=username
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
    assert received == {"analysis": 1726, "account": 1992, "username": "t3076"}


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
