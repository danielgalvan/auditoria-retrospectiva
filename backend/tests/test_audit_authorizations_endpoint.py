from app.routers import audit_authorizations as authorizations_router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client


def test_get_authorizations_uses_the_selected_guide(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        authorizations_router, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        authorizations_router,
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
    monkeypatch.setattr(
        authorizations_router, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        authorizations_router, "get_account_guide_number", lambda *_: 330
    )
    monkeypatch.setattr(
        authorizations_router,
        "get_audit_authorizations",
        lambda _, guide: [{"guideNumber": str(guide)}],
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/9795/authorizations?nr_seq_conta=12890&connection=OPS_Projetos"
        )

    assert response.json() == [{"guideNumber": "330"}]


def test_get_authorizations_returns_not_found_when_account_has_no_guide(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        authorizations_router, "get_user_connection", lambda *_: connection
    )
    monkeypatch.setattr(
        authorizations_router, "get_account_guide_number", lambda *_: None
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/9795/authorizations?nr_seq_conta=12890&connection=OPS_Projetos"
        )

    assert response.status_code == 404
    assert response.json()["detail"] == "Guia não encontrada para a conta selecionada"
    assert connection.closed is True
