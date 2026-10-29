from app.routers.audit.items import audit_discount_reasons as discount_reasons_router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client, as_managed_connection



def test_get_discount_reasons_uses_session_establishment(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        discount_reasons_router, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        discount_reasons_router,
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
    monkeypatch.setattr(
        discount_reasons_router, "managed_user_connection", as_managed_connection(lambda *_: connection)
    )
    monkeypatch.setattr(
        discount_reasons_router,
        "get_audit_discount_reasons",
        lambda _, __, motive_type="N": received.update(motive_type=motive_type) or [],
    )

    with authenticated_client() as client:
        response = client.get(
            "/audits/discount-reasons?connection=OPS_Projetos&ie_tipo_motivo=S"
        )

    assert response.status_code == 200
    assert received == {"motive_type": "S"}
