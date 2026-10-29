import pytest

from app.routers.admin.catalogs import tiss_glosa_reasons as router
from app.schemas.admin.catalogs.tiss_glosa_reasons import TissGlosaReasonsBulkUpdatePayload
from tests.audit_endpoint_helpers import FakeConnection, authenticated_client, as_managed_connection



def test_get_catalog_uses_the_session_connection_and_closes_it(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "get_tiss_glosa_reason_catalog",
        lambda db: [{"sequence": 17, "code": "1005", "enabled": True}],
    )

    with authenticated_client() as client:
        response = client.get("/tiss-glosa-reasons?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == [{"sequence": 17, "code": "1005", "enabled": True}]
    assert connection.closed is True


def test_bulk_update_records_audit_event_and_returns_updated_count(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "set_tiss_glosa_reasons_enabled",
        lambda *args: received.update(args=args) or 2,
    )
    monkeypatch.setattr(
        router,
        "record_audit_event",
        lambda *args, **kwargs: received.update(event=kwargs),
    )

    with authenticated_client(username="ana") as client:
        response = client.put(
            "/tiss-glosa-reasons/bulk?connection=OPS_Projetos",
            json={"reason_sequences": [17, 18], "enabled": True},
        )

    assert response.status_code == 200
    assert response.json() == {"updatedCount": 2}
    assert received["args"] == (connection, [17, 18], True, "ana")
    assert received["event"]["action"] == "tiss_glosa_reasons_bulk_changed"
    assert received["event"]["details"] == {"affected_count": 2, "enabled": True}
    assert connection.closed is True


def test_bulk_update_can_require_opinion_and_records_that_change(monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "set_tiss_glosa_reasons_opinion_required",
        lambda *args: received.update(args=args) or 2,
    )
    monkeypatch.setattr(
        router,
        "record_audit_event",
        lambda *args, **kwargs: received.update(event=kwargs),
    )

    response = router.update_tiss_glosa_reasons_bulk_route(
        TissGlosaReasonsBulkUpdatePayload(
            reason_sequences=[17, 18],
            requires_opinion=True,
        ),
        connection="OPS_Projetos",
        session={"username": "ana"},
    )

    assert response == {"updatedCount": 2}
    assert received["args"] == (connection, [17, 18], True, "ana")
    assert received["event"]["details"] == {"affected_count": 2, "requires_opinion": True}
    assert connection.closed is True


@pytest.mark.parametrize(
    "payload",
    [
        {"reason_sequences": [], "enabled": True},
        {"reason_sequences": [0], "enabled": True},
        {"reason_sequences": [17, 17], "enabled": True},
        {"reason_sequences": [17]},
    ],
)
def test_bulk_endpoint_rejects_invalid_payloads(payload):
    with authenticated_client() as client:
        response = client.put(
            "/tiss-glosa-reasons/bulk?connection=OPS_Projetos",
            json=payload,
        )

    assert response.status_code == 422


@pytest.mark.parametrize(
    ("error", "expected_status"),
    [(LookupError("Fora da versão."), 404), (ValueError("Habilitação inválida."), 422)],
)
def test_bulk_endpoint_maps_business_errors_and_closes_connection(
    monkeypatch, error, expected_status
):
    connection = FakeConnection()
    monkeypatch.setattr(router, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        router,
        "set_tiss_glosa_reasons_enabled",
        lambda *_: (_ for _ in ()).throw(error),
    )

    with authenticated_client() as client:
        response = client.put(
            "/tiss-glosa-reasons/bulk?connection=OPS_Projetos",
            json={"reason_sequences": [17], "enabled": False},
        )

    assert response.status_code == expected_status
    assert response.json()["detail"] == str(error)
    assert connection.closed is True
