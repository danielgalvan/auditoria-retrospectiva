from app.routers.audit.items import audit_discount_reasons as router
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client, as_managed_connection



def test_audit_endpoint_returns_only_enabled_reasons_and_closes_connection(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "get_tiss_glosa_reason_catalog",
        lambda _: [
            {
                "sequence": 17,
                "code": "1005",
                "description": "Motivo ativo",
                "enabled": True,
                "requiresOpinion": True,
                "updatedBy": "ana",
                "updatedAt": "2026-10-13",
            },
            {
                "sequence": 18,
                "code": "1006",
                "description": "Motivo inativo",
                "enabled": False,
                "updatedBy": None,
                "updatedAt": None,
            },
        ],
    )

    with authenticated_client() as client:
        response = client.get("/audits/tiss-glosa-reasons?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == [
        {
            "sequence": 17,
            "code": "1005",
            "description": "Motivo ativo",
            "requiresOpinion": True,
        }
    ]
    assert connection.closed is True
