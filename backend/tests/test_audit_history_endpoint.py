import pytest
from fastapi.testclient import TestClient

from app.auth import require_authenticated_connection
from app.main import app
from app.routers import audit_history as audit_model
from app.routers import interchange_reports as interchange_report_model


class FakeConnection:
    def __init__(self):
        self.closed = False

    def cursor(self):
        return FakeCursor()

    def close(self):
        self.closed = True


class FakeCursor:
    def var(self, _type):
        output = type("Output", (), {})()
        output.getvalue = lambda: output.value
        return output

    def callproc(self, _name, parameters):
        output = parameters[-1]
        output.value = type("Result", (), {"fetchone": lambda _: ("Em auditoria", "A", None, None, "t3590", None, None, "S", None, "N", "", "", "N"), "close": lambda _: None})()

    def execute(self, *_args, **_kwargs):
        pass

    def close(self):
        pass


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
def test_interchange_report_doctors_uses_the_selected_connection(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(interchange_report_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        interchange_report_model,
        "get_interchange_report_doctors",
        lambda _: [{"code": "12", "name": "Dra. Ana", "status": "A"}],
    )

    response = client.get("/audits/interchange-report-doctors?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == [{"code": "12", "name": "Dra. Ana", "status": "A"}]
    assert connection.closed is True


def test_interchange_report_interface_returns_the_saved_header(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(interchange_report_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        interchange_report_model,
        "get_interchange_report_interface",
        lambda *_: {"reportId": "41", "patientName": "Maria"},
    )

    response = client.get("/audits/1720/interchange-report?connection=OPS_Projetos&nr_seq_conta=7260")

    assert response.status_code == 200
    assert response.json() == {"saved": True, "data": {"reportId": "41", "patientName": "Maria"}}
    assert connection.closed is True


def test_interchange_report_interface_saves_the_header(client, monkeypatch):
    connection = FakeConnection()
    received = {}
    monkeypatch.setattr(interchange_report_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        interchange_report_model,
        "save_interchange_report_interface",
        lambda _, analysis, data, username: received.update(
            analysis=analysis,
            data=data,
            username=username,
        ) or {"reportId": "41"},
    )

    response = client.put("/audits/1720/interchange-report?connection=OPS_Projetos", json={
        "nr_seq_conta": 7260,
        "ie_conta_parcial": False,
        "nm_beneficiario": "Maria",
        "nr_requisicao": "REQ-20",
        "cd_beneficiario": "1586532",
        "ds_idade": "35 anos",
    })

    assert response.status_code == 200
    assert response.json() == {"reportId": "41"}
    assert received["analysis"] == 1720
    assert received["data"]["nr_seq_conta"] == 7260
    assert received["username"] == "t3590"
    assert connection.closed is True


def test_interchange_report_interface_deletes_the_saved_header(client, monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(interchange_report_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(interchange_report_model, "delete_interchange_report_interface", lambda *_: True)

    response = client.delete(
        "/audits/1720/interchange-report?connection=OPS_Projetos&nr_seq_conta=7260",
    )

    assert response.status_code == 200
    assert response.json() == {"deleted": True}
    assert connection.closed is True
