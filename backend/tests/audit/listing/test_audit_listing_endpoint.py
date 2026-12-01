import pytest
from fastapi.testclient import TestClient

from app.security.audit_area_access import require_audit_area_access
from app.security.session import require_authenticated_connection
from app.main import app
from app.routers.audit.listing import audit_listing

from tests.audit_endpoint_helpers import as_managed_connection


class FakeConnection:
    def __init__(self):
        self.closed = False

    def close(self):
        self.closed = True


def test_listing_router_uses_listing_dependencies(monkeypatch):
    connection = FakeConnection()
    rows = [{"nrSeqAnalise": 9145}]
    session = {"connection": "OPS_Projetos", "username": "t3076"}
    app.dependency_overrides[require_authenticated_connection] = lambda: session
    app.dependency_overrides[require_audit_area_access] = lambda: session
    monkeypatch.setattr(audit_listing, "managed_user_connection", as_managed_connection(lambda *_: connection))
    monkeypatch.setattr(
        audit_listing, "get_audit_list_data", lambda *_args, **_kwargs: rows
    )

    try:
        with TestClient(app) as client:
            response = client.get(
                "/audits/?connection=OPS_Projetos&nr_seq_analise=9145"
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json() == rows
    assert connection.closed is True


@pytest.mark.parametrize(
    ("query", "expected"),
    [
        ("auditor_responsibility=mine", {"auditor_responsibility": "mine"}),
        ("guide_type=INTERNAÇÃO", {"guide_type": "INTERNAÇÃO"}),
        ("audit_status=TECHNICAL_FINALIZED", {"audit_status": "TECHNICAL_FINALIZED"}),
        ("responsible_group=61", {"responsible_group": 61}),
        ("batch_number=1091", {"batch_number": 1091}),
        ("batch_protocol=1871", {"batch_protocol": 1871}),
        ("provider_name=Hospital", {"provider_name": "Hospital"}),
        (
            "original_value_from=10&original_value_to=20",
            {"original_value_from": 10.0, "original_value_to": 20.0},
        ),
        (
            "beneficiary_code=00320000051987210&beneficiary_name=Aglaci&operator_guide=295",
            {
                "beneficiary_code": "00320000051987210",
                "beneficiary_name": "Aglaci",
                "operator_guide": "295",
            },
        ),
        ("release_audit_alert=true", {"release_audit_alert": True}),
        ("analysis_origin=TASY", {"analysis_origin": "TASY"}),
    ],
)
def test_listing_router_passes_filters(monkeypatch, query, expected):
    connection = FakeConnection()
    received = {}
    session = {"connection": "OPS_Projetos", "username": "t3076"}
    app.dependency_overrides[require_authenticated_connection] = lambda: session
    app.dependency_overrides[require_audit_area_access] = lambda: session
    monkeypatch.setattr(audit_listing, "managed_user_connection", as_managed_connection(lambda *_: connection))

    def fake_list(*args, **kwargs):
        received.update(
            {
                "auditor_responsibility": args[4],
                "guide_type": args[2],
                "audit_status": args[3],
                "responsible_group": args[6],
                "batch_number": args[7],
                "batch_protocol": args[8],
                "provider_name": args[9],
                **kwargs,
            }
        )
        return []

    monkeypatch.setattr(audit_listing, "get_audit_list_data", fake_list)
    try:
        with TestClient(app) as client:
            response = client.get(f"/audits/?connection=OPS_Projetos&{query}")
    finally:
        app.dependency_overrides.clear()
    assert response.status_code == 200
    for key, value in expected.items():
        assert received[key] == value
