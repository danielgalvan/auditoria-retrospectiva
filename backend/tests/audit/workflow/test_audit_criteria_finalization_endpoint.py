import pytest

from app.routers.audit.workflow import audit_criteria_finalization as finalization_router
from tests.audit_endpoint_helpers import FakeConnection, as_managed_connection, authenticated_client


@pytest.fixture(autouse=True)
def manager_check_uses_test_role(monkeypatch):
    monkeypatch.setattr(
        finalization_router,
        "has_management_role",
        lambda session: session.get("profile_role") == "G",
    )


def make_target(audit_number, group_number):
    return {
        "auditNumber": audit_number,
        "criterionType": "V",
        "valueType": "C",
        "criterionValue": "200,00",
        "matchedProcedure": None,
        "matchedProcedureCount": 0,
        "status": "Pendente",
        "receivedDate": "10/11/2026",
        "startDate": "11/11/2026",
        "releaseDate": None,
        "analysisDeadline": None,
        "presentedValue": "R$ 150,00",
        "calculatedValue": "R$ 100,00",
        "discountedValue": "R$ 0,00",
        "releasedValue": "R$ 100,00",
        "groupNumber": group_number,
        "groupName": f"Grupo {group_number}",
        "groupRole": "N",
    }


def test_preview_groups_targets_and_returns_analysis_values(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(
        finalization_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        finalization_router,
        "_get_targets",
        lambda *_: [make_target(1001, 61), make_target(1001, 62)],
    )

    with authenticated_client(profile_role="G", establishment=1) as client:
        response = client.get(
            "/audits/criteria-finalization/7/preview?connection=OPS_Projetos"
        )

    assert response.status_code == 200
    payload = response.json()
    assert payload["auditCount"] == 1
    assert payload["groupCount"] == 2
    assert payload["audits"][0]["calculatedValue"] == "R$ 100,00"
    assert [group["groupNumber"] for group in payload["audits"][0]["groups"]] == [61, 62]
    assert connection.closed


def test_non_manager_cannot_preview_criteria(monkeypatch):
    monkeypatch.setattr(
        finalization_router,
        "_get_targets",
        lambda *_: (_ for _ in ()).throw(AssertionError("não deve consultar Oracle")),
    )

    with authenticated_client(profile_role="E") as client:
        response = client.get(
            "/audits/criteria-finalization/7/preview?connection=OPS_Projetos"
        )

    assert response.status_code == 403


def test_execute_only_selected_audits_and_returns_partial_failures(monkeypatch):
    connection = FakeConnection()
    calls = []
    monkeypatch.setattr(
        finalization_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        finalization_router,
        "_get_targets",
        lambda *_: [
            make_target(1001, 61),
            make_target(1001, 62),
            make_target(1002, 63),
        ],
    )

    def finalize(_connection, audit_number, group_number, *_args):
        calls.append((audit_number, group_number))
        if group_number == 62:
            raise RuntimeError("falha simulada")
        return "Finalizado"

    monkeypatch.setattr(finalization_router, "finalize_group_as_manager", finalize)
    monkeypatch.setattr(finalization_router, "record_audit_event", lambda *_args, **_kwargs: None)

    with authenticated_client(profile_role="G", establishment=1) as client:
        response = client.post(
            "/audits/criteria-finalization/7?connection=OPS_Projetos",
            json={"audit_numbers": [1001]},
        )

    assert response.status_code == 200
    assert calls == [(1001, 61), (1001, 62)]
    assert response.json()["successCount"] == 1
    assert response.json()["failureCount"] == 1
    assert connection.closed


def test_execute_rejects_audit_outside_current_criterion_targets(monkeypatch):
    connection = FakeConnection()
    calls = []
    monkeypatch.setattr(
        finalization_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        finalization_router,
        "_get_targets",
        lambda *_: [make_target(1001, 61)],
    )
    monkeypatch.setattr(
        finalization_router,
        "finalize_group_as_manager",
        lambda *args: calls.append(args),
    )

    with authenticated_client(profile_role="G", establishment=1) as client:
        response = client.post(
            "/audits/criteria-finalization/7?connection=OPS_Projetos",
            json={"audit_numbers": [9999]},
        )

    assert response.status_code == 409
    assert calls == []
    assert connection.closed
