import pytest

from app.routers.audit.context import audit_protocol as protocol_router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client, as_managed_connection



def test_get_protocol_uses_the_selected_protocol(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(protocol_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        protocol_router,
        "get_audit_protocol",
        lambda _, protocol: {"protocolNumber": str(protocol), "provider": "Prestador"},
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/9795/protocol?nr_seq_protocolo=1527&connection=OPS_Projetos"
        )

    assert response.json() == {"protocolNumber": "1527", "provider": "Prestador"}


def test_get_protocol_resolves_number_from_account(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(protocol_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        protocol_router,
        "get_account_protocol_number",
        lambda db_connection, audit_number, account_number: received.update(
            lookup=(db_connection, audit_number, account_number)
        )
        or 1527,
    )
    monkeypatch.setattr(
        protocol_router,
        "get_audit_protocol",
        lambda db_connection, protocol_number: {
            "protocolNumber": str(protocol_number),
            "provider": "Prestador",
        },
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/9795/protocol?nr_seq_conta=13470&connection=OPS_Projetos"
        )

    assert response.status_code == 200
    assert response.json() == {"protocolNumber": "1527", "provider": "Prestador"}
    assert received["lookup"] == (connection, 9795, 13470)
    assert connection.closed is True


def test_get_protocol_returns_not_found_when_account_has_no_protocol(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(protocol_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        protocol_router, "get_account_protocol_number", lambda *_: None
    )
    monkeypatch.setattr(
        protocol_router,
        "get_audit_protocol",
        lambda *_: (_ for _ in ()).throw(AssertionError("Não deveria consultar")),
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/9795/protocol?nr_seq_conta=13470&connection=OPS_Projetos"
        )

    assert response.status_code == 404
    assert response.json()["detail"] == "Protocolo não encontrado para a conta selecionada"
    assert connection.closed is True


def test_get_protocol_returns_not_found_when_protocol_details_are_missing(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(protocol_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(protocol_router, "get_audit_protocol", lambda *_: None)

    with authenticated_client() as client:
        response = client.get(
            "/audits/9795/protocol?nr_seq_protocolo=1527&connection=OPS_Projetos"
        )

    assert response.status_code == 404
    assert response.json()["detail"] == "Protocolo não encontrado"
    assert connection.closed is True


@pytest.mark.parametrize("protocols", [[], [{"protocolNumber": "1819", "accountCount": 3}], [{"protocolNumber": "1819", "accountCount": 1}, {"protocolNumber": "1871", "accountCount": 2}]])
def test_protocols_endpoint_uses_analysis_without_requiring_an_account(monkeypatch, protocols):
    connection = FakeConnection()
    calls = []
    monkeypatch.setattr(protocol_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(protocol_router, "get_audit_protocols", lambda db, analysis: calls.append((db, analysis)) or protocols)
    with authenticated_client() as client:
        response = client.get("/audits/9885/protocols?connection=OPS_Projetos")
    assert response.status_code == 200
    assert response.json() == protocols
    assert calls == [(connection, 9885)]
    assert connection.closed is True


def test_protocols_endpoint_releases_connection_after_query_error(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(protocol_router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    def fail(*_):
        raise RuntimeError("falha de consulta")
    monkeypatch.setattr(protocol_router, "get_audit_protocols", fail)
    with authenticated_client() as client, pytest.raises(RuntimeError, match="falha de consulta"):
        client.get("/audits/9885/protocols?connection=OPS_Projetos")
    assert connection.closed is True
