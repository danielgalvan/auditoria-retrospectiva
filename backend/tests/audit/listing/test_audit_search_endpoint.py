import pytest
from fastapi import BackgroundTasks, Response
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.security.audit_area_access import require_audit_area_access
from app.security.session import require_authenticated_connection
from app.main import app
from app.routers.audit.listing import audit_search as audit_search_model
from app.schemas.audit.audit_search import AuditSearchPayload

from tests.audit_endpoint_helpers import as_managed_connection


class FakeConnection:
    def __init__(self):
        self.closed = False

    def close(self):
        self.closed = True


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(
        audit_search_model, "record_audit_event", lambda *_args, **_kwargs: None
    )
    session = {
        "connection": "OPS_Projetos",
        "username": "t3076",
        "profile_code": 42,
    }
    app.dependency_overrides[require_authenticated_connection] = lambda: session
    app.dependency_overrides[require_audit_area_access] = lambda: session
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_search_payload_preserves_provider_protocol_as_text():
    payload = AuditSearchPayload.model_validate({"provider_protocol": "001051834"})

    assert payload.provider_protocol == "001051834"


def test_search_passes_provider_protocol_to_the_oracle_search(monkeypatch):
    connection = FakeConnection()
    received = {}
    recorded_event = {}
    monkeypatch.setattr(
        audit_search_model,
        "managed_user_connection",
        as_managed_connection(lambda *_args: connection),
    )
    monkeypatch.setattr(
        audit_search_model,
        "record_audit_event",
        lambda *_args, **kwargs: recorded_event.update(
            connection_closed=connection.closed, kwargs=kwargs
        ),
    )
    monkeypatch.setattr(
        audit_search_model,
        "schedule_endpoint_metric",
        lambda *_args, **_kwargs: None,
    )

    def execute(_connection, filters, *_args):
        received.update(filters)
        return 3001, [], "nr_protocolo_prestador=001051834;", 0

    monkeypatch.setattr(audit_search_model, "execute_audit_search", execute)
    response = audit_search_model.search_audits(
        AuditSearchPayload(provider_protocol="001051834"),
        BackgroundTasks(),
        response=Response(),
        connection="OPS_Projetos",
        session={"username": "t3590", "establishment": 1},
    )

    assert response["transactionId"] == 3001
    assert response["audits"] == []
    assert response["totalCount"] == 0
    assert response["serverPaginated"] is False
    assert received["provider_protocol"] == "001051834"
    assert connection.closed is True
    assert recorded_event["connection_closed"] is True
    assert recorded_event["kwargs"]["result_count"] == 0


def test_second_consultation_search_forces_role_and_removes_status_filters(
    monkeypatch,
):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        audit_search_model,
        "managed_user_connection",
        as_managed_connection(lambda *_args: connection),
    )
    monkeypatch.setattr(
        audit_search_model, "record_audit_event", lambda *_args, **_kwargs: None
    )
    monkeypatch.setattr(
        audit_search_model, "schedule_endpoint_metric", lambda *_args, **_kwargs: None
    )

    def execute(_connection, filters, *_args):
        received.update(filters)
        return 3002, [], [], 0, 1.5

    monkeypatch.setattr(
        audit_search_model, "execute_second_consultation_search", execute
    )
    response = audit_search_model.search_second_consultation_audits(
        AuditSearchPayload(
            group_role="M",
            status_codes=["A"],
            analysis_situation=1,
            date_from="2026-11-01",
            date_to="2026-11-18",
        ),
        BackgroundTasks(),
        response=Response(),
        connection="OPS_Projetos",
        session={"username": "t3590", "establishment": 1},
    )

    assert response["transactionId"] == 3002
    assert received["group_role"] == "S"
    assert received["date_filter"] is None
    assert received["status_codes"] == []
    assert received["analysis_situation"] == 0
    assert connection.closed is True


def test_second_consultation_search_pages_cached_backend_results(monkeypatch):
    connection = FakeConnection()
    session = {
        "username": "t3590",
        "establishment": 1,
        "profile_code": 42,
    }
    candidates = [
        {
            "nrSeqAnalise": 1,
            "attendanceIntervalDays": 15,
            "attendanceDate": "17/11/2026",
            "provider": "Prestador A",
            "beneficiary": "Beneficiário A",
            "cardNumber": "CARTEIRA-1",
            "selectedGuides": [
                {"guideSequence": 101, "guideNumber": "A", "accountNumbers": ["1"]}
            ],
            "unselectedGuides": [
                {"guideSequence": 104, "guideNumber": "D", "accountNumbers": ["5"]}
            ],
            "_secondConsultationCounts": {
                "selected": 2,
                "unselected": 2,
                "unidentified": 0,
            },
            "currentGuides": [
                {"guideSequence": 101, "guideNumber": "A", "accountNumbers": ["1"]},
                {"guideSequence": 104, "guideNumber": "D", "accountNumbers": ["5"]},
            ],
            "guideAuthorizations": [
                {
                    "guideNumber": "A",
                    "authorization": "AUT-A",
                    "requestNumber": "10",
                    "accountNumber": "1",
                },
                {
                    "guideNumber": "D",
                    "authorization": "AUT-D",
                    "requestNumber": "20",
                    "accountNumber": "5",
                },
            ],
            "previousAttendances": [
                {
                    "guideNumber": "G-101",
                    "attendanceDate": "12/11/2026",
                    "intervalDays": 5,
                    "analysisNumber": 501,
                    "currentAccountNumber": "1",
                },
                {
                    "guideNumber": "G-100",
                    "attendanceDate": "02/11/2026",
                    "intervalDays": 15,
                    "analysisNumber": 490,
                    "currentAccountNumber": "1",
                },
                {
                    "guideNumber": "G-NAO-SELECIONADA",
                    "intervalDays": 40,
                    "currentAccountNumber": "5",
                },
            ],
        },
        {
            "nrSeqAnalise": 3,
            "attendanceIntervalDays": 10,
            "selectedGuides": [
                {"guideSequence": 101, "guideNumber": "A", "accountNumbers": ["2"]},
                {"guideSequence": 102, "guideNumber": "B", "accountNumbers": ["3"]},
            ],
            "unselectedGuides": [
                {"guideSequence": 103, "guideNumber": "C", "accountNumbers": ["4"]},
            ],
        },
        {
            "nrSeqAnalise": 4,
            "selectedGuides": [],
            "unselectedGuides": [
                {"guideSequence": 103, "guideNumber": "C", "accountNumbers": ["4"]},
                {"guideSequence": 104, "guideNumber": "D", "accountNumbers": ["5"]},
            ],
        },
    ]
    calls = []

    monkeypatch.setattr(
        audit_search_model,
        "managed_user_connection",
        as_managed_connection(lambda *_args: connection),
    )
    monkeypatch.setattr(
        audit_search_model, "record_audit_event", lambda *_args, **_kwargs: None
    )
    monkeypatch.setattr(
        audit_search_model, "schedule_endpoint_metric", lambda *_args, **_kwargs: None
    )

    def search(_connection, filters, *_args):
        calls.append(filters)
        ordered = audit_search_model.sort_second_consultation_audits(
            audit_search_model.selected_audits(candidates), filters.get("sort_criteria")
        )
        page_size = filters["page_size"]
        start = (filters["page_number"] - 1) * page_size
        return 3301, ordered[start : start + page_size], candidates, len(ordered), 2.5

    monkeypatch.setattr(
        audit_search_model, "execute_second_consultation_search", search
    )
    first_response = audit_search_model.search_second_consultation_audits(
        AuditSearchPayload(
            attendance_interval_days_from=10,
            attendance_interval_days_to=15,
            date_filter="receivedDate",
            date_from="2026-11-01",
            date_to="2026-11-18",
            page_number=1,
            page_size=1,
            sort_criteria=[{"column_id": "auditNumber", "direction": "asc"}],
        ),
        BackgroundTasks(),
        response=Response(),
        connection="OPS_Projetos",
        session=session,
    )

    second_response = audit_search_model.search_second_consultation_audits(
        AuditSearchPayload(
            search_id=first_response["searchId"],
            page_only=True,
            page_number=2,
            page_size=1,
            sort_criteria=[{"column_id": "auditNumber", "direction": "desc"}],
        ),
        BackgroundTasks(),
        response=Response(),
        connection="OPS_Projetos",
        session=session,
    )

    for response in (first_response, second_response):
        assert len(response["audits"]) == 1
        audit = response["audits"][0]
        assert audit["operatorGuide"] == "A"
        assert [guide["guideNumber"] for guide in audit["currentGuides"]] == ["A"]
        assert [item["authorization"] for item in audit["guideAuthorizations"]] == [
            "AUT-A"
        ]
        assert [item["guideNumber"] for item in audit["previousAttendances"]] == [
            "G-101",
            "G-100",
        ]
        assert "unselectedGuides" not in audit
    assert candidates[0]["unselectedGuides"][0]["guideNumber"] == "D"
    assert second_response["totalCount"] == 2
    assert first_response["selectedGuideCount"] == 2
    assert second_response["selectedGuideCount"] == 2
    assert first_response["unselectedGuideCount"] == 2
    assert second_response["unselectedGuideCount"] == 2
    assert second_response["transactionId"] == 3301
    assert len(calls) == 1
    assert connection.closed is True


def test_second_consultation_rejects_reversed_interval_bounds():
    with pytest.raises(ValidationError, match="limite final do intervalo"):
        AuditSearchPayload(
            attendance_interval_days_from=16,
            attendance_interval_days_to=15,
        )


def test_second_consultation_requires_operator_and_day_value_together():
    with pytest.raises(ValidationError, match="comparador e a quantidade de dias"):
        AuditSearchPayload(attendance_interval_operator=">=")

    with pytest.raises(ValidationError, match="comparador e a quantidade de dias"):
        AuditSearchPayload(attendance_interval_days=15)

    payload = AuditSearchPayload(
        attendance_interval_operator="=", attendance_interval_days=15
    )
    assert payload.attendance_interval_operator == "="
    assert payload.attendance_interval_days == 15


def test_search_audits_passes_native_filters_and_session_user(client, monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        audit_search_model,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        audit_search_model, "schedule_endpoint_metric", lambda *_args, **_kwargs: None
    )

    def execute(
        _, filters, username, establishment, profile_code, previous_transaction_id
    ):
        received.update(
            {
                "filters": filters,
                "username": username,
                "establishment": establishment,
                "profile_code": profile_code,
                "previous_transaction_id": previous_transaction_id,
            }
        )
        return 3001, [], "interface_cd_prestador=27014;", 0

    monkeypatch.setattr(audit_search_model, "execute_audit_search", execute)

    response = client.post(
        "/audits/search?connection=OPS_Projetos",
        json={
            "provider_code": "27014",
            "provider_protocol": "001051834",
            "group_role": "M",
            "status_codes": ["A", "G"],
            "analysis_situation": 1,
            "analysis_origin_scope": "interchange",
            "value_filter": "releasedValue",
            "amount_from": "100.50",
            "amount_to": "200.00",
        },
    )

    assert response.status_code == 200
    assert response.json()["transactionId"] == 3001
    assert response.json()["audits"] == []
    assert response.json()["totalCount"] == 0
    assert received["username"] == "t3076"
    assert received["establishment"] == 1
    assert received["profile_code"] == 42
    assert received["filters"]["provider_code"] == "27014"
    assert received["filters"]["provider_protocol"] == "001051834"
    assert received["filters"]["group_role"] == "M"
    assert received["filters"]["status_codes"] == ["A", "G"]
    assert "is_management_profile" not in received["filters"]
    assert received["filters"]["value_filter"] == "releasedValue"
    assert connection.closed is True


def test_search_rejects_unknown_group_role(client):
    response = client.post(
        "/audits/search?connection=OPS_Projetos",
        json={"group_role": "X"},
    )

    assert response.status_code == 422


def test_search_accepts_no_current_group_filter(client, monkeypatch):
    monkeypatch.setattr(
        audit_search_model,
        "managed_user_connection",
        as_managed_connection(lambda *_: FakeConnection()),
    )
    monkeypatch.setattr(
        audit_search_model, "schedule_endpoint_metric", lambda *_args, **_kwargs: None
    )
    received = {}

    def execute(_connection, filters, *_args):
        received["group_role"] = filters["group_role"]
        return 3003, [], "", 0

    monkeypatch.setattr(audit_search_model, "execute_audit_search", execute)
    response = client.post(
        "/audits/search?connection=OPS_Projetos",
        json={"group_role": "N"},
    )

    assert response.status_code == 200
    assert received["group_role"] == "N"


def test_search_accepts_other_groups_filter(client, monkeypatch):
    monkeypatch.setattr(
        audit_search_model,
        "managed_user_connection",
        as_managed_connection(lambda *_: FakeConnection()),
    )
    monkeypatch.setattr(
        audit_search_model, "schedule_endpoint_metric", lambda *_args, **_kwargs: None
    )
    received = {}

    def execute(_connection, filters, *_args):
        received["group_role"] = filters["group_role"]
        return 3003, [], "", 0

    monkeypatch.setattr(audit_search_model, "execute_audit_search", execute)
    response = client.post(
        "/audits/search?connection=OPS_Projetos",
        json={"group_role": "O"},
    )

    assert response.status_code == 200
    assert received["group_role"] == "O"


def test_search_passes_the_active_profile_code_without_a_manager_filter(
    client, monkeypatch
):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        audit_search_model,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        audit_search_model, "schedule_endpoint_metric", lambda *_args, **_kwargs: None
    )

    def execute(_connection, filters, *_args):
        received["filters"] = filters
        received["profile_code"] = _args[2]
        return 3002, [], "", 0

    monkeypatch.setattr(audit_search_model, "execute_audit_search", execute)
    response = client.post(
        "/audits/search?connection=OPS_Projetos",
        json={},
    )

    assert response.status_code == 200
    assert received["profile_code"] == 42
    assert "is_management_profile" not in received["filters"]
    assert connection.closed is True


def test_search_uses_the_selected_profile_not_another_available_profile(
    client, monkeypatch
):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(
        audit_search_model,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        audit_search_model, "schedule_endpoint_metric", lambda *_args, **_kwargs: None
    )

    def execute(_connection, filters, *_args):
        received["filters"] = filters
        received["profile_code"] = _args[2]
        return 3003, [], "", 0

    monkeypatch.setattr(audit_search_model, "execute_audit_search", execute)
    response = client.post("/audits/search?connection=OPS_Projetos", json={})

    assert response.status_code == 200
    assert received["profile_code"] == 42
    assert connection.closed is True


def test_search_records_unexpected_errors_as_endpoint_metrics(client, monkeypatch):
    connection = FakeConnection()
    recorded = {}
    monkeypatch.setattr(
        audit_search_model,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        audit_search_model,
        "execute_audit_search",
        lambda *_: (_ for _ in ()).throw(RuntimeError("Oracle indisponível")),
    )
    monkeypatch.setattr(
        audit_search_model,
        "schedule_endpoint_metric",
        lambda *args, **kwargs: recorded.update(args=args, kwargs=kwargs),
    )

    with pytest.raises(RuntimeError, match="Oracle indisponível"):
        audit_search_model.search_audits(
            audit_search_model.AuditSearchPayload(),
            BackgroundTasks(),
            response=Response(),
            connection="OPS_Projetos",
            session={"username": "t3076"},
        )

    assert recorded["args"][1] == "OPS_Projetos"
    assert isinstance(recorded["kwargs"]["error"], RuntimeError)
    assert connection.closed is True


def test_search_audit_providers_uses_the_session_establishment(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        audit_search_model,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        audit_search_model,
        "search_providers",
        lambda _, name, establishment: [{"id": str(establishment), "name": name}],
    )

    response = client.get(
        "/audits/provider-search?connection=OPS_Projetos&name=Hospital"
    )

    assert response.status_code == 200
    assert response.json() == [{"id": "1", "name": "Hospital"}]
    assert connection.closed is True
