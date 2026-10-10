import json
from uuid import UUID

import pytest

from app.services.observability import audit_event_logging as service
from app.services.observability import audit_event_sanitization as sanitization


class FakeVariable:
    def __init__(self):
        self.value = None

    def setvalue(self, _position, value):
        self.value = value

    def getvalue(self):
        return self.value


class FakeCursor:
    def __init__(self, fail=False):
        self.fail = fail
        self.variables = []
        self.call = None
        self.closed = False

    def var(self, _kind):
        variable = FakeVariable()
        self.variables.append(variable)
        return variable

    def callproc(self, name, arguments):
        self.call = (name, arguments)
        if self.fail:
            raise RuntimeError("não deve ser exposto")
        arguments[-1].value = 72

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, fail=False):
        self.fake_cursor = FakeCursor(fail)
        self.committed = False
        self.rolled_back = False
        self.closed = False

    def cursor(self):
        return self.fake_cursor

    def commit(self):
        self.committed = True

    def rollback(self):
        self.rolled_back = True

    def close(self):
        self.closed = True


def test_record_event_uses_session_identity_sanitizes_values_and_commits(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(service, "get_connection", lambda _name: connection)
    monkeypatch.setenv("APP_ENV", "  qa-1 ")

    with service.audit_operation() as operation_id:
        sequence = service.record_audit_event(
            "OPS_Projetos",
            {"connection": "OPS_Projetos", "username": "t3590", "profile_code": "10", "establishment": "2"},
            category="change",
            action="profile_switched",
            outcome="succeeded",
            source="backend",
            resource_type="profile",
            resource_id=10,
            http_method="post",
            endpoint="/profiles/10?token=secret",
            http_status=200,
            duration_ms=2.1236,
            result_count="1",
            error_summary="Bearer abc.def; password=secret",
            details={"changed_fields": ["profileName", "profileCode"], "affected_count": 1},
        )

    assert sequence == 72
    assert connection.committed and not connection.rolled_back and connection.closed
    assert connection.fake_cursor.closed
    name, arguments = connection.fake_cursor.call
    assert name == "INTERFACE_LOG_EVENTOS_PCK.REGISTRAR_EVENTO"
    assert arguments[0] == operation_id
    assert UUID(arguments[0])
    assert arguments[1:4] == ["CHANGE", "profile_switched", "SUCCEEDED"]
    assert arguments[4:9] == ["t3590", 10, 2, "QA-1", "BACKEND"]
    assert arguments[9:14] == ["PROFILE", "10", "POST", "/profiles/{id}", 200]
    assert arguments[14:18] == [2.124, 1, None, None]
    assert "abc.def" not in arguments[18]
    assert "secret" not in arguments[18]
    assert arguments[19].value == json.dumps(
        {"changed_fields": ["profileCode", "profileName"], "affected_count": 1},
        ensure_ascii=False,
        separators=(",", ":"),
    )


def test_record_event_is_best_effort_and_rolls_back_oracle_failures(monkeypatch, caplog):
    connection = FakeConnection(fail=True)
    monkeypatch.setattr(service, "get_connection", lambda _name: connection)

    sequence = service.record_audit_event(
        "OPS_Projetos",
        {"connection": "OPS_Projetos", "username": "t3590"},
        category="ERROR",
        action="search_failed",
        outcome="FAILED",
    )

    assert sequence is None
    assert connection.rolled_back and connection.closed
    assert connection.fake_cursor.closed
    assert "não deve ser exposto" not in caplog.text
    assert "Falha ao persistir evento de auditoria Oracle." in caplog.text


def test_record_event_rejects_untrusted_or_mismatched_values_without_connecting(monkeypatch):
    calls = []
    monkeypatch.setattr(service, "get_connection", lambda name: calls.append(name))

    assert service.record_audit_event(
        "OPS_Projetos",
        {"connection": "OUTRA", "username": "t3590"},
        category="ACCESS",
        action="screen_opened",
        outcome="SUCCEEDED",
    ) is None
    assert service.record_audit_event(
        "OPS_Projetos",
        {"connection": "OPS_Projetos", "username": "t3590"},
        category="ACCESS",
        action="invalid action",
        outcome="SUCCEEDED",
        details={"request_body": "sensitive"},
    ) is None
    assert calls == []


@pytest.mark.parametrize(
    "overrides",
    [
        {"category": "unknown"},
        {"outcome": "unknown"},
        {"source": "unknown"},
        {"resource_type": "bad value"},
        {"resource_id": "bad value"},
        {"http_method": "TRACE"},
        {"http_status": 99},
        {"duration_ms": -1},
        {"result_count": -1},
        {"error_code": "bad value"},
        {"error_stage": "bad value"},
    ],
)
def test_record_event_rejects_invalid_structured_fields_before_connecting(monkeypatch, overrides):
    calls = []
    monkeypatch.setattr(service, "get_connection", lambda name: calls.append(name))
    arguments = {
        "category": "ACCESS",
        "action": "screen_opened",
        "outcome": "SUCCEEDED",
    }
    arguments.update(overrides)

    assert service.record_audit_event(
        "OPS_Projetos",
        {"connection": "OPS_Projetos", "username": "t3590"},
        **arguments,
    ) is None
    assert calls == []


def test_record_event_is_best_effort_when_opening_connection_fails(monkeypatch, caplog):
    monkeypatch.setattr(
        service,
        "get_connection",
        lambda _name: (_ for _ in ()).throw(RuntimeError("segredo do Oracle")),
    )

    assert service.record_audit_event(
        "OPS_Projetos", None, category="ERROR", action="request_failed", outcome="FAILED"
    ) is None
    assert "segredo do Oracle" not in caplog.text


def test_record_event_swallows_cleanup_errors_after_oracle_failure(monkeypatch):
    connection = FakeConnection(fail=True)
    connection.rollback = lambda: (_ for _ in ()).throw(RuntimeError("rollback"))
    connection.close = lambda: (_ for _ in ()).throw(RuntimeError("close"))
    connection.fake_cursor.close = lambda: (_ for _ in ()).throw(RuntimeError("cursor close"))
    monkeypatch.setattr(service, "get_connection", lambda _name: connection)

    assert service.record_audit_event(
        "OPS_Projetos", None, category="ERROR", action="request_failed", outcome="FAILED"
    ) is None


def test_record_event_returns_none_when_oracle_does_not_return_a_sequence(monkeypatch):
    connection = FakeConnection()
    connection.fake_cursor.callproc = lambda _name, _arguments: None
    monkeypatch.setattr(service, "get_connection", lambda _name: connection)

    assert service.record_audit_event(
        "OPS_Projetos", None, category="ACCESS", action="screen_opened", outcome="SUCCEEDED"
    ) is None
    assert connection.committed and connection.closed


def test_audit_operation_scopes_and_restores_operation_id():
    assert service.current_audit_operation_id() is None
    with service.audit_operation() as first:
        assert service.current_audit_operation_id() == first
        UUID(first)
        with service.audit_operation() as second:
            assert second != first
            assert service.current_audit_operation_id() == second
        assert service.current_audit_operation_id() == first
    assert service.current_audit_operation_id() is None


def test_detail_sanitizer_rejects_unapproved_keys_and_malformed_values():
    assert sanitization.sanitize_details({"file_extension": ".PDF", "integration_system": "tasy"}) == (
        '{"file_extension":"pdf","integration_system":"TASY"}'
    )
    for details in (
        {"payload": {"token": "secret"}},
        {"changed_fields": ["invalid field"]},
        {"file_extension": "pdf/../txt"},
        {"integration_system": "UNKNOWN"},
        {"affected_count": -1},
    ):
        with pytest.raises(ValueError):
            sanitization.sanitize_details(details)
