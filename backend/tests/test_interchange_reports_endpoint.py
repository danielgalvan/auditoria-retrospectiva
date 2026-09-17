from fastapi.testclient import TestClient

from app.auth import require_authenticated_connection
from app.main import app
from app.routers import interchange_reports as reports_router


class FinalizedCursor:
    def var(self, _type):
        output = type("Output", (), {})()
        output.getvalue = lambda: output.value
        return output

    def callproc(self, _name, parameters):
        output = parameters[-1]
        output.value = type("Result", (), {"fetchone": lambda _: ("Atendimento encerrado", "T", None, None, "", None, None, "N", None, "S", "", "", "N"), "close": lambda _: None})()

    def execute(self, *_args, **_kwargs):
        pass

    def close(self):
        pass


class FinalizedConnection:
    def __init__(self):
        self.closed = False

    def cursor(self):
        return FinalizedCursor()

    def close(self):
        self.closed = True


def test_interchange_report_changes_are_rejected_for_finalized_audit(monkeypatch):
    connection = FinalizedConnection()
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos",
        "username": "t3590",
    }
    monkeypatch.setattr(reports_router, "get_user_connection", lambda *_: connection)

    try:
        with TestClient(app) as client:
            response = client.delete(
                "/audits/9741/interchange-report?nr_seq_conta=12530&connection=OPS_Projetos"
            )
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 409
    assert "não pode ser editada" in response.json()["detail"]
    assert connection.closed is True
