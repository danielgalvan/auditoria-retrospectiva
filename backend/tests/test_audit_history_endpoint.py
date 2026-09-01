import pytest
from fastapi.testclient import TestClient

from app.auth import require_authenticated_connection
from app.main import app
from app.models import audit as audit_model


class FakeConnection:
    def __init__(self):
        self.closed = False

    def close(self):
        self.closed = True


@pytest.fixture
def client():
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos",
        "username": "t3590",
        "audit_search_transaction_id": 2406,
    }
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_get_audit_history_returns_previous_guides_with_totals(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audit_model,
        "get_previous_analysis_guides",
        lambda *_: [{
            "accountNumber": "7260",
            "number": "114",
            "provider": "Hospital Vita Batel S A",
            "issuedDate": "26/07/2026",
            "type": "Guia de SP/SADT",
            "originalValue": 173.29,
            "currentValue": 0,
            "discountValue": 173.29,
            "itemQuantity": 1,
            "status": "Em auditoria",
        }],
    )

    response = client.get("/audits/1720/history?connection=OPS_Projetos&nr_seq_segurado=105")

    assert response.status_code == 200
    assert response.json()["guides"][0]["originalValue"] == 173.29
    assert response.json()["guides"][0]["itemQuantity"] == 1
    assert connection.closed is True


def test_history_export_uses_previous_guides_instead_of_mock_data(client, monkeypatch):
    connection = FakeConnection()
    captured = {}
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(audit_model, "get_previous_analysis_guides", lambda *_: [{"accountNumber": "7260"}])
    monkeypatch.setattr(audit_model, "build_previous_guides_history", lambda *args: {"auditNumber": args[0], "guides": args[2]})
    monkeypatch.setattr(
        audit_model,
        "build_history_csv",
        lambda history: (captured.update(history=history), b"csv")[1],
    )

    response = client.get("/audits/1720/history/export?connection=OPS_Projetos&nr_seq_segurado=105")

    assert response.status_code == 200
    assert captured["history"] == {"auditNumber": 1720, "guides": [{"accountNumber": "7260"}]}
    assert connection.closed is True


def test_interchange_report_uses_selected_audit_data_from_the_session(client, monkeypatch):
    connection = FakeConnection()
    received_transactions = []
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audit_model,
        "get_audit_technical_data",
        lambda _, __, transaction: received_transactions.append(transaction) or {"status": "Em auditoria", "periodStart": "28/08/2026", "periodEnd": "31/08/2026"},
    )
    monkeypatch.setattr(
        audit_model,
        "get_beneficiary_data",
        lambda *_: {"beneficiary": "Maria", "codBeneficiario": "105", "age": "35 anos", "gender": "Feminino"},
    )
    monkeypatch.setattr(audit_model, "build_interchange_report", lambda technical, beneficiary: {"technical": technical, "beneficiary": beneficiary})

    response = client.get("/audits/1720/interchange-report?connection=OPS_Projetos&nr_id_transacao=2982")

    assert response.status_code == 200
    assert response.json()["beneficiary"]["codBeneficiario"] == "105"
    assert received_transactions == [2982]
    assert connection.closed is True


def test_interchange_report_logs_when_selected_audit_is_not_available(client, monkeypatch):
    connection = FakeConnection()
    logged_events = []
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(audit_model, "get_audit_technical_data", lambda *_: None)
    monkeypatch.setattr(audit_model, "get_beneficiary_data", lambda *_: None)
    monkeypatch.setattr(audit_model, "record_log", lambda *args: logged_events.append(args))

    response = client.get(
        "/audits/1720/interchange-report?connection=OPS_Projetos",
        headers={"X-Client-Source": "InterchangeReport"},
    )

    assert response.status_code == 404
    assert logged_events[0][:3] == (
        "error",
        "interchange_report_not_found",
        "Não há dados para exibir no Relatório de Intercâmbio.",
    )
    assert logged_events[0][3]["auditNumber"] == 1720
    assert logged_events[0][3]["frontendSource"] == "InterchangeReport"
