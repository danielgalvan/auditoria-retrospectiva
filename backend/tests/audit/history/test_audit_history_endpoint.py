import pytest
from fastapi.testclient import TestClient

from app.security.session import require_authenticated_connection
from app.main import app
from app.routers.audit.context import audit_history as audit_model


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
        output.value = type(
            "Result",
            (),
            {
                "fetchone": lambda _: (
                    "Em auditoria",
                    "A",
                    None,
                    None,
                    "t3590",
                    None,
                    None,
                    "S",
                    None,
                    "N",
                    "",
                    "",
                    "N",
                ),
                "close": lambda _: None,
            },
        )()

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
        lambda *_: [
            {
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
            }
        ],
    )

    response = client.get(
        "/audits/1720/history?connection=OPS_Projetos&nr_seq_segurado=105"
    )

    assert response.status_code == 200
    assert response.json()["guides"][0]["originalValue"] == 173.29
    assert response.json()["guides"][0]["itemQuantity"] == 1
    assert connection.closed is True


def test_get_audit_history_returns_404_and_logs_when_no_previous_guides(
    client, monkeypatch
):
    connection = FakeConnection()
    logs = []
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(audit_model, "get_previous_analysis_guides", lambda *_: [])
    monkeypatch.setattr(audit_model, "record_log", lambda *args: logs.append(args))

    response = client.get(
        "/audits/1720/history?connection=OPS_Projetos&nr_seq_segurado=105",
        headers={"X-Client-Source": "audit-history"},
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Não há guias anteriores para a análise"
    assert logs[0][0:3] == (
        "error",
        "previous_guides_not_found",
        "Não há guias anteriores para a análise.",
    )
    assert logs[0][3]["frontendSource"] == "audit-history"
    assert logs[0][3]["parameters"] == {
        "nr_seq_analise": 1720,
        "nr_seq_segurado": 105,
    }
    assert connection.closed is True


def test_history_export_uses_previous_guides_instead_of_mock_data(client, monkeypatch):
    connection = FakeConnection()
    captured = {}
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audit_model,
        "get_previous_analysis_guides",
        lambda *_: [{"accountNumber": "7260"}],
    )
    monkeypatch.setattr(
        audit_model,
        "build_previous_guides_history",
        lambda *args: {"auditNumber": args[0], "guides": args[2]},
    )
    monkeypatch.setattr(
        audit_model,
        "build_history_csv",
        lambda history: (captured.update(history=history), b"csv")[1],
    )

    response = client.get(
        "/audits/1720/history/export?connection=OPS_Projetos&nr_seq_segurado=105"
    )

    assert response.status_code == 200
    assert captured["history"] == {
        "auditNumber": 1720,
        "guides": [{"accountNumber": "7260"}],
    }
    assert connection.closed is True


def test_history_pdf_export_returns_pdf_with_expected_filename(client, monkeypatch):
    connection = FakeConnection()
    captured = {}
    monkeypatch.setattr(audit_model, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        audit_model,
        "get_previous_analysis_guides",
        lambda *_: [{"accountNumber": "7260"}],
    )
    monkeypatch.setattr(
        audit_model,
        "build_previous_guides_history",
        lambda *args: {"auditNumber": args[0], "guides": args[2]},
    )
    monkeypatch.setattr(
        audit_model,
        "build_history_pdf",
        lambda history: (captured.update(history=history), b"%PDF-test")[1],
    )

    response = client.get(
        "/audits/1720/history/pdf?connection=OPS_Projetos&nr_seq_segurado=105"
    )

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert 'filename="auditoria-1720.pdf"' in response.headers["content-disposition"]
    assert response.content == b"%PDF-test"
    assert captured["history"] == {
        "auditNumber": 1720,
        "guides": [{"accountNumber": "7260"}],
    }
    assert connection.closed is True
