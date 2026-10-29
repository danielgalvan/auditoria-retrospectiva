from app.routers.audit.items import audit_authorizations as authorizations_router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client, as_managed_connection



def test_get_authorizations_loads_all_authorizations_for_the_analysis(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        authorizations_router, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        authorizations_router,
        "get_audit_authorizations",
        lambda _, audit: received.update(audit=audit)
        or [{"guideNumber": "330"}, {"guideNumber": "331"}],
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/9795/authorizations?connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert received == {"audit": 9795}
    assert response.json() == [{"guideNumber": "330"}, {"guideNumber": "331"}]


def test_get_authorizations_does_not_require_an_account_or_guide(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        authorizations_router, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        authorizations_router,
        "get_audit_authorizations",
        lambda _, audit: [{"guideNumber": "330", "auditNumber": audit}],
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/9795/authorizations?nr_seq_conta=12890&nr_seq_guia=330&"
            "connection=OPS_Projetos"
        )

    assert response.json() == [{"guideNumber": "330", "auditNumber": 9795}]


def test_get_authorizations_returns_empty_list_when_analysis_has_no_authorizations(
    monkeypatch,
):
    connection = FakeConnection()
    monkeypatch.setattr(
        authorizations_router, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        authorizations_router, "get_audit_authorizations", lambda *_: []
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/9795/authorizations?connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert response.json() == []
    assert connection.closed is True
