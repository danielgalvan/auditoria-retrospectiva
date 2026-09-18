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


def test_update_audited_cid_persists_it_in_the_selected_account(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(cid_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(cid_router, "ensure_audit_route_editable", lambda *_: None)
    monkeypatch.setattr(
        cid_router,
        "update_account_audited_cid",
        lambda _, audit, account, cid, username: received.update(
            audit=audit, account=account, cid=cid, username=username
        )
        or cid,
    )
    monkeypatch.setattr(cid_router, "get_account_cid", lambda *_: {"auditedCid": "M17"})

    with authenticated_client() as client:
        response = client.patch(
            "/audits/8355/audited-cid?connection=OPS_Projetos&nr_seq_conta=9777",
            json={"cid": "m17"},
        )

    assert response.json() == {"auditedCid": "M17"}
    assert received == {
        "audit": 8355,
        "account": 9777,
        "cid": "M17",
        "username": "t3076",
    }


def test_update_audited_cid_allows_removing_the_cid(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(cid_router, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(cid_router, "ensure_audit_route_editable", lambda *_: None)
    monkeypatch.setattr(cid_router, "update_account_audited_cid", lambda *_: None)
    monkeypatch.setattr(cid_router, "get_account_cid", lambda *_: {"auditedCid": ""})

    with authenticated_client() as client:
        response = client.patch(
            "/audits/9885/audited-cid?connection=OPS_Projetos&nr_seq_conta=13470",
            json={"cid": ""},
        )

    assert response.json() == {"auditedCid": ""}
