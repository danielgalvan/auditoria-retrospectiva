from fastapi import status

from app.routers.audit.items import audit_cid_honoraria as cid_router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client, as_managed_connection



def test_search_account_cids_uses_the_term_informed_by_the_user(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(cid_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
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
    monkeypatch.setattr(cid_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(cid_router, "ensure_audit_route_editable", lambda *_: None)
    monkeypatch.setattr(
        cid_router,
        "update_account_audited_cid",
        lambda _, audit, cid, username, position: received.update(
            audit=audit, cid=cid, username=username, position=position
        )
        or {
            "auditedCid": f"{cid} – Gonartrose",
            "auditedCids": [
                {
                    "position": position,
                    "code": cid,
                    "description": "Gonartrose",
                    "display": f"{cid} – Gonartrose",
                }
            ],
        },
    )
    with authenticated_client() as client:
        response = client.patch(
            "/audits/8355/audited-cid?connection=OPS_Projetos",
            json={"cid": "m17", "position": 2},
        )

    assert response.json() == {
        "auditedCid": "M17 – Gonartrose",
        "auditedCids": [
            {
                "position": 2,
                "code": "M17",
                "description": "Gonartrose",
                "display": "M17 – Gonartrose",
            }
        ],
    }
    assert received == {
        "audit": 8355,
        "cid": "M17",
        "username": "t3076",
        "position": 2,
    }


def test_update_audited_cid_allows_removing_the_cid(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(cid_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(cid_router, "ensure_audit_route_editable", lambda *_: None)
    monkeypatch.setattr(
        cid_router,
        "update_account_audited_cid",
        lambda *_: {"auditedCid": "", "auditedCids": []},
    )
    with authenticated_client() as client:
        response = client.patch(
            "/audits/9885/audited-cid?connection=OPS_Projetos",
            json={"cid": "", "position": 1},
        )

    assert response.json() == {"auditedCid": "", "auditedCids": []}


def test_update_audited_cid_returns_conflict_when_primary_has_secondaries(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(cid_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(cid_router, "ensure_audit_route_editable", lambda *_: None)

    def reject_primary_delete(*_):
        raise ValueError("Remova os CIDs secundários antes do CID principal.")

    monkeypatch.setattr(cid_router, "update_account_audited_cid", reject_primary_delete)
    with authenticated_client() as client:
        response = client.patch(
            "/audits/9885/audited-cid?connection=OPS_Projetos",
            json={"cid": "", "position": 1},
        )

    assert response.status_code == status.HTTP_409_CONFLICT
    assert response.json() == {
        "detail": "Remova os CIDs secundários antes do CID principal."
    }


def test_get_account_cid_uses_the_materialized_transaction(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(cid_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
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


def test_get_account_cid_returns_not_found_when_core_has_no_cid(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(cid_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(cid_router, "get_account_cid", lambda *_: None)

    with authenticated_client() as client:
        response = client.get(
            "/audits/9885/account-cid?connection=OPS_Projetos"
            "&nr_seq_conta=13470&nr_id_transacao=2548"
        )

    assert response.status_code == 404
    assert response.json()["detail"] == "CID principal não encontrado para a conta"
    assert connection.closed is True


def test_get_audit_honoraria_returns_items_for_materialized_transaction(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(cid_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        cid_router,
        "get_account_honoraria",
        lambda db_connection, audit_number, transaction_id: received.update(
            call=(db_connection, audit_number, transaction_id)
        )
        or [{"id": "43", "finalValue": 163.37}],
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/9885/account-honoraria?connection=OPS_Projetos"
            "&nr_id_transacao=2548"
        )

    assert response.status_code == 200
    assert response.json() == {"items": [{"id": "43", "finalValue": 163.37}]}
    assert received["call"] == (connection, 9885, 2548)
    assert connection.closed is True
