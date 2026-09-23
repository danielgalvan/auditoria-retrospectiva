from app.routers import audit_protocol as protocol_router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client


def test_get_protocol_uses_the_selected_protocol(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(protocol_router, "get_user_connection", lambda *_: connection)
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
