from app.routers import audit_cid_honoraria as cid_router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client


def test_search_account_cids_uses_the_term_informed_by_the_user(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(cid_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        cid_router,
        "search_cids",
        lambda _, term: [{"code": "Z479", "description": term}],
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/cid-search?connection=OPS_Projetos&term=ortopedico"
        )

    assert response.json() == [{"code": "Z479", "description": "ortopedico"}]


def test_update_audited_cid_persists_it_in_the_analysis(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(cid_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(cid_router, "ensure_audit_route_editable", lambda *_: None)
    monkeypatch.setattr(
        cid_router,
        "update_account_audited_cid",
        lambda _, audit, cid, username: received.update(
            audit=audit, cid=cid, username=username
        )
        or cid,
    )
    with authenticated_client() as client:
        response = client.patch(
            "/audits/8355/audited-cid?connection=OPS_Projetos",
            json={"cid": "m17"},
        )

    assert response.json() == {"auditedCid": "M17"}
    assert received == {
        "audit": 8355,
        "cid": "M17",
        "username": "t3076",
    }


def test_update_audited_cid_allows_removing_the_cid(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(cid_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(cid_router, "ensure_audit_route_editable", lambda *_: None)
    monkeypatch.setattr(cid_router, "update_account_audited_cid", lambda *_: None)
    with authenticated_client() as client:
        response = client.patch(
            "/audits/9885/audited-cid?connection=OPS_Projetos",
            json={"cid": ""},
        )

    assert response.json() == {"auditedCid": ""}


def test_get_account_cid_uses_the_materialized_transaction(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(cid_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        cid_router,
        "get_account_cid",
        lambda _, audit, transaction, account: received.update(
            audit=audit, transaction=transaction, account=account
        )
        or {"display": "Constipacao", "auditedCid": ""},
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/9885/account-cid?connection=OPS_Projetos&nr_seq_conta=13470&nr_id_transacao=2548"
        )

    assert response.status_code == 200
    assert received == {"audit": 9885, "transaction": 2548, "account": 13470}
