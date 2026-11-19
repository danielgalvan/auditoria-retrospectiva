from app.routers.observability import access_events as router
from tests.audit_endpoint_helpers import authenticated_client


def test_screen_opened_accepts_interchange_doctors_and_records_access(monkeypatch):
    events = []
    monkeypatch.setattr(router, "record_audit_event", lambda *args, **kwargs: events.append((args, kwargs)))

    with authenticated_client(username="ana") as client:
        response = client.post(
            "/access-events/screen-opened?connection=OPS_Projetos",
            json={"screen_code": "interchange_doctors"},
        )

    assert response.status_code == 204
    assert events[0][0] == ("OPS_Projetos", {"connection": "OPS_Projetos", "username": "ana", "audit_search_transaction_id": 2406, "audit_billing_transaction_id": 2077})
    assert events[0][1]["category"] == "ACCESS"
    assert events[0][1]["resource_type"] == "SCREEN"
    assert events[0][1]["resource_id"] == "interchange_doctors"


def test_screen_opened_accepts_audit_protocols_and_records_access(monkeypatch):
    events = []
    monkeypatch.setattr(
        router,
        "record_audit_event",
        lambda *args, **kwargs: events.append((args, kwargs)),
    )

    with authenticated_client(username="ana") as client:
        response = client.post(
            "/access-events/screen-opened?connection=OPS_Projetos",
            json={"screen_code": "audit_protocols"},
        )

    assert response.status_code == 204
    assert events[0][1]["resource_id"] == "audit_protocols"


def test_screen_opened_accepts_audit_protocol_item_and_records_access(monkeypatch):
    events = []
    monkeypatch.setattr(
        router,
        "record_audit_event",
        lambda *args, **kwargs: events.append((args, kwargs)),
    )

    with authenticated_client(username="ana") as client:
        response = client.post(
            "/access-events/screen-opened?connection=OPS_Projetos",
            json={"screen_code": "audit_protocol_item"},
        )

    assert response.status_code == 204
    assert events[0][1]["resource_id"] == "audit_protocol_item"


def test_screen_opened_accepts_users_and_team_and_records_access(monkeypatch):
    events = []
    monkeypatch.setattr(router, "record_audit_event", lambda *args, **kwargs: events.append((args, kwargs)))

    with authenticated_client(username="ana") as client:
        response = client.post(
            "/access-events/screen-opened?connection=OPS_Projetos",
            json={"screen_code": "users_and_team"},
        )

    assert response.status_code == 204
    assert events[0][1]["resource_id"] == "users_and_team"


def test_screen_opened_accepts_second_consultation_audits_and_records_access(monkeypatch):
    events = []
    monkeypatch.setattr(
        router,
        "record_audit_event",
        lambda *args, **kwargs: events.append((args, kwargs)),
    )

    with authenticated_client(username="ana") as client:
        response = client.post(
            "/access-events/screen-opened?connection=OPS_Projetos",
            json={"screen_code": "second_consultation_audits"},
        )

    assert response.status_code == 204
    assert events[0][1]["resource_id"] == "second_consultation_audits"


def test_screen_opened_rejects_unknown_code():
    with authenticated_client() as client:
        response = client.post(
            "/access-events/screen-opened?connection=OPS_Projetos",
            json={"screen_code": "unknown_screen"},
        )

    assert response.status_code == 422
