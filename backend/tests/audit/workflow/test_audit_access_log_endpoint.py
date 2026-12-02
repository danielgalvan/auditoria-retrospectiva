import pytest
from fastapi import HTTPException

from app.routers.audit.workflow import audit_access_log as access_log_router

from tests.audit_endpoint_helpers import as_managed_connection


class FakeConnection:
    def __init__(self):
        self.closed = False

    def close(self):
        self.closed = True


def test_entry_passes_current_group_and_client_id_to_access_log(monkeypatch):
    db_connection = FakeConnection()
    session = {"username": "t3590", "profile_role": "E"}
    received = {}
    monkeypatch.setattr(
        access_log_router, "profile_can_edit_audits", lambda *_: True
    )
    monkeypatch.setattr(
        access_log_router, "managed_user_connection", as_managed_connection(lambda *_: db_connection)
    )
    monkeypatch.setattr(
        access_log_router, "get_start_analysis_decision", lambda *_: "started"
    )
    monkeypatch.setattr(
        access_log_router,
        "get_audit_editability",
        lambda *_: {
            "readOnly": False,
            "requiresStartConfirmation": False,
            "responsibleGroup": 62,
            "auditGroupSequence": 731,
        },
    )

    def start(*args):
        received["args"] = args
        return {"active": True, "accessType": "A"}

    monkeypatch.setattr(access_log_router, "start_audit_access", start)

    result = access_log_router.enter_audit_access(
        15, "A", "tab-client-123", "OPS", session
    )

    assert result == {"active": True, "accessType": "A"}
    assert received["args"] == (
        db_connection,
        session,
        15,
        "A",
        62,
        "tab-client-123",
    )
    assert db_connection.closed


def test_entry_blocks_analysis_access_before_confirmation(monkeypatch):
    db_connection = FakeConnection()
    monkeypatch.setattr(
        access_log_router, "profile_can_edit_audits", lambda *_: True
    )
    monkeypatch.setattr(
        access_log_router, "managed_user_connection", as_managed_connection(lambda *_: db_connection)
    )
    monkeypatch.setattr(access_log_router, "get_start_analysis_decision", lambda *_: "")
    monkeypatch.setattr(
        access_log_router,
        "get_audit_editability",
        lambda *_: {
            "readOnly": False,
            "requiresStartConfirmation": True,
            "auditGroupSequence": None,
        },
    )
    monkeypatch.setattr(
        access_log_router,
        "start_audit_access",
        lambda *_: pytest.fail("Não deve gravar acesso antes da confirmação"),
    )

    with pytest.raises(HTTPException) as error:
        access_log_router.enter_audit_access(
            15,
            "A",
            "tab-client-123",
            "OPS",
            {"username": "t3590", "profile_role": "E"},
        )

    assert error.value.status_code == 409
    assert (
        error.value.detail
        == "Confirme o início da análise antes de registrar o acesso."
    )
    assert db_connection.closed


def test_entry_rejects_edit_access_when_oracle_denies_session_role(monkeypatch):
    db_connection = FakeConnection()
    monkeypatch.setattr(
        access_log_router, "managed_user_connection", as_managed_connection(lambda *_: db_connection)
    )
    monkeypatch.setattr(access_log_router, "get_start_analysis_decision", lambda *_: "")
    monkeypatch.setattr(
        access_log_router,
        "get_audit_editability",
        lambda *_: {"readOnly": False, "requiresStartConfirmation": False},
    )
    monkeypatch.setattr(
        access_log_router, "profile_can_edit_audits", lambda *_: False
    )

    with pytest.raises(HTTPException) as error:
        access_log_router.enter_audit_access(
            15, "A", "tab-client-123", "OPS", {"username": "t3590", "profile_role": "V"}
        )

    assert error.value.status_code == 403
    assert error.value.detail == (
        "O papel Visualização permite apenas consultar auditorias."
    )
    assert db_connection.closed


def test_view_entry_is_allowed_when_oracle_marks_analysis_read_only(monkeypatch):
    db_connection = FakeConnection()
    session = {"username": "t3590", "profile_role": "E"}
    monkeypatch.setattr(
        access_log_router, "managed_user_connection", as_managed_connection(lambda *_: db_connection)
    )
    monkeypatch.setattr(access_log_router, "get_start_analysis_decision", lambda *_: "")
    monkeypatch.setattr(
        access_log_router,
        "get_audit_editability",
        lambda *_: {
            "readOnly": True,
            "requiresStartConfirmation": False,
            "auditGroupSequence": None,
        },
    )
    monkeypatch.setattr(
        access_log_router,
        "start_audit_access",
        lambda *_args: {"active": True, "accessType": "V"},
    )

    result = access_log_router.enter_audit_access(
        15, "V", "tab-client-123", "OPS", session
    )

    assert result == {"active": True, "accessType": "V"}
    assert db_connection.closed


def test_exit_uses_client_record_and_closes_oracle_connection(monkeypatch):
    db_connection = FakeConnection()
    record = {"analysis_sequence": 15, "access_type": "V"}
    session = {"username": "t3590"}
    received = {}
    monkeypatch.setattr(
        access_log_router,
        "get_session_audit_access_record",
        lambda *_: record,
    )
    monkeypatch.setattr(
        access_log_router, "managed_user_connection", as_managed_connection(lambda *_: db_connection)
    )

    def end(*args):
        received["args"] = args
        return {"closed": True}

    monkeypatch.setattr(access_log_router, "end_audit_access", end)

    result = access_log_router.exit_audit_access(15, "tab-client-123", "OPS", session)

    assert result == {"closed": True}
    assert received["args"] == (db_connection, session, 15, "tab-client-123")
    assert db_connection.closed
