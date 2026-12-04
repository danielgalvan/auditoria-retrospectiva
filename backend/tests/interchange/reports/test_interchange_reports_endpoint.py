import pytest
from fastapi.testclient import TestClient

from app.security.session import require_authenticated_connection
from app.main import app
from app.routers.interchange import interchange_reports as reports_router
from app.routers.interchange import interchange_catalogs as catalogs_router

from tests.audit_endpoint_helpers import as_managed_connection


class FinalizedCursor:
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
                    "Atendimento encerrado",
                    "T",
                    None,
                    None,
                    "",
                    None,
                    None,
                    "N",
                    None,
                    "S",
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


class FinalizedConnection:
    def __init__(self):
        self.closed = False

    def cursor(self):
        return FinalizedCursor()

    def close(self):
        self.closed = True


class EditableConnection(FinalizedConnection):
    def cursor(self):
        return type(
            "Cursor",
            (),
            {
                "var": lambda _self, _type: type(
                    "Output", (), {"getvalue": lambda output: output.value}
                )(),
                "callproc": lambda _self, _name, parameters: setattr(
                    parameters[-1],
                    "value",
                    type(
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
                    )(),
                ),
                "close": lambda _self: None,
            },
        )()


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


def test_interchange_report_doctors_uses_the_selected_connection(client, monkeypatch):
    connection = EditableConnection()
    monkeypatch.setattr(
        catalogs_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        catalogs_router,
        "get_interchange_report_doctors_for_user",
        lambda _connection, _username, _role: [
            {"code": "12", "name": "Dra. Ana", "status": "A", "isCurrentUser": False}
        ],
    )

    response = client.get("/audits/interchange-report-doctors?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == [
        {
            "code": "12",
            "name": "Dra. Ana",
            "status": "A",
            "isCurrentUser": False,
        }
    ]
    assert connection.closed is True


def test_interchange_report_interface_returns_the_saved_header(client, monkeypatch):
    connection = EditableConnection()
    monkeypatch.setattr(
        reports_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        reports_router,
        "get_interchange_report_interface",
        lambda *_: {"reportId": "41", "patientName": "Maria"},
    )

    response = client.get("/audits/1720/interchange-report?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.json() == {
        "saved": True,
        "data": {"reportId": "41", "patientName": "Maria"},
    }
    assert connection.closed is True


def test_interchange_report_pdf_returns_pdf_with_expected_filename(client, monkeypatch):
    connection = EditableConnection()
    monkeypatch.setattr(
        reports_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        reports_router,
        "get_interchange_report_interface",
        lambda *_: {"details": {"NR_SEQ_GRUPO_MEMBRO_MED": "287"}},
    )
    monkeypatch.setattr(
        reports_router,
        "get_interchange_report_doctors",
        lambda _: [{"code": "287", "name": "Diego Miranda dos Santos"}],
    )
    monkeypatch.setattr(
        reports_router,
        "build_interchange_report_pdf",
        lambda report, audit, member: (
            assert_pdf_arguments(report, audit, member) or b"%PDF-test"
        ),
    )

    response = client.get("/audits/1720/interchange-report/pdf?connection=OPS_Projetos")

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert 'filename="intercambio-1720.pdf"' in response.headers["content-disposition"]
    assert response.content == b"%PDF-test"
    assert connection.closed is True


def assert_pdf_arguments(report, audit, member):
    assert report == {"details": {"NR_SEQ_GRUPO_MEMBRO_MED": "287"}}
    assert audit == 1720
    assert member == "Diego Miranda dos Santos"


def test_interchange_report_interface_saves_the_header(client, monkeypatch):
    connection = EditableConnection()
    received = {}
    monkeypatch.setattr(
        reports_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        reports_router, "get_interchange_report_interface", lambda *_: None
    )
    monkeypatch.setattr(
        reports_router,
        "save_interchange_report_interface",
        lambda _, analysis, data, username, profile_role: (
            received.update(
                analysis=analysis,
                data=data,
                username=username,
                profile_role=profile_role,
            )
            or {"reportId": "41"}
        ),
    )

    response = client.put(
        "/audits/1720/interchange-report?connection=OPS_Projetos",
        json={
            "ie_conta_parcial": False,
            "nm_beneficiario": "Maria",
            "nr_requisicao": "REQ-20",
            "cd_beneficiario": "1586532",
            "ds_idade": "35 anos",
        },
    )

    assert response.status_code == 200
    assert response.json() == {"reportId": "41"}
    assert received["analysis"] == 1720
    assert "nr_seq_conta" not in received["data"]
    assert received["username"] == "t3590"
    assert received["profile_role"] is None
    assert connection.closed is True


def test_interchange_report_interface_deletes_the_saved_header(client, monkeypatch):
    connection = EditableConnection()
    monkeypatch.setattr(
        reports_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        reports_router, "delete_interchange_report_interface", lambda *_: True
    )

    response = client.delete(
        "/audits/1720/interchange-report?connection=OPS_Projetos",
    )

    assert response.status_code == 200
    assert response.json() == {"deleted": True}
    assert connection.closed is True


def test_interchange_report_changes_are_allowed_for_finalized_audit(monkeypatch):
    connection = FinalizedConnection()
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos",
        "username": "t3590",
    }
    monkeypatch.setattr(
        reports_router,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        reports_router, "get_interchange_report_interface", lambda *_: None
    )
    monkeypatch.setattr(
        reports_router,
        "save_interchange_report_interface",
        lambda *_: {"reportId": "42"},
    )
    monkeypatch.setattr(
        reports_router, "delete_interchange_report_interface", lambda *_: True
    )

    try:
        with TestClient(app) as client:
            saved = client.put(
                "/audits/9741/interchange-report?connection=OPS_Projetos",
                json={
                    "ie_conta_parcial": False,
                    "nm_beneficiario": "Maria",
                },
            )
            deleted = client.delete(
                "/audits/9741/interchange-report?connection=OPS_Projetos"
            )
    finally:
        app.dependency_overrides.clear()

    assert saved.status_code == 200
    assert saved.json() == {"reportId": "42"}
    assert deleted.status_code == 200
    assert deleted.json() == {"deleted": True}
    assert connection.closed is True
