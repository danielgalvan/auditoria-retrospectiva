from contextlib import contextmanager
import time

import pytest

from app.services.audit.workflow import audit_access_logging as access_logging


class FakeCursor:
    def __init__(self):
        self.calls = []

    def var(self, _type):
        return object()

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))

    def close(self):
        pass


class FakeConnection:
    def __init__(self):
        self.fake_cursor = FakeCursor()

    def cursor(self):
        return self.fake_cursor

    def close(self):
        pass


@pytest.fixture(autouse=True)
def presence_database(tmp_path, monkeypatch):
    monkeypatch.setenv(
        access_logging.ACCESS_PRESENCE_DATABASE_ENV,
        str(tmp_path / "audit-access-presence.sqlite3"),
    )


def test_default_presence_database_uses_persistent_application_data(
    tmp_path, monkeypatch
):
    monkeypatch.delenv(access_logging.ACCESS_PRESENCE_DATABASE_ENV, raising=False)
    monkeypatch.setenv("LOCALAPPDATA", str(tmp_path / "local-app-data"))

    assert access_logging._database_path() == (
        tmp_path
        / "local-app-data"
        / "AuditoriaRetrospectiva"
        / "audit-access-presence.sqlite3"
    )


def test_entry_uses_analysis_group_type_and_user_and_stores_presence():
    db_connection = FakeConnection()
    session = {
        "connection": "OPS_Projetos",
        "username": "t3590",
        "establishment": 1,
        "profile_code": 5,
    }

    result = access_logging.start_audit_access(
        db_connection, session, 15, "V", None, "test-client-1"
    )

    procedure, parameters = db_connection.fake_cursor.calls[0]
    assert procedure == "PLS_GRAVAR_LOG_ACESSO_ANALISE"
    assert parameters[:6] == [15, None, "V", "E", "t3590", 1]
    assert result == {"active": True, "accessType": "V"}
    assert session[access_logging.AUDIT_ACCESS_MODES_KEY]["15"] == "V"
    assert (
        access_logging._get_record_state(
            access_logging.get_session_audit_access_record(session, 15, "test-client-1")
        )[0]
        == "OPEN"
    )


def test_heartbeat_only_updates_local_presence_for_fresh_access(monkeypatch):
    db_connection = FakeConnection()
    session = {"connection": "OPS", "username": "daniel", "establishment": 1}
    access_logging.start_audit_access(
        db_connection, session, 22, "A", 731, "test-client-2"
    )

    def unexpected_oracle_call(*_args):
        raise AssertionError("Heartbeat recente não deve chamar Oracle")

    monkeypatch.setattr(
        access_logging, "_call_record_procedure", unexpected_oracle_call
    )

    assert access_logging.heartbeat_audit_access(session, 22, "test-client-2") == {
        "active": True,
        "reopened": False,
    }


def test_access_mode_tracks_only_unexpired_entries():
    db_connection = FakeConnection()
    session = {"connection": "OPS", "username": "daniel", "establishment": 1}
    access_logging.start_audit_access(
        db_connection, session, 27, "V", 731, "test-client-view"
    )
    access_logging.start_audit_access(
        db_connection, session, 27, "A", 731, "test-client-edit"
    )
    view_record = access_logging.get_session_audit_access_record(
        session, 27, "test-client-view"
    )

    assert access_logging.get_audit_access_mode(session, 27) == "V"

    access_logging._mark_closed(view_record, "CLOSED_TIMEOUT")

    assert access_logging.get_audit_access_mode(session, 27) == "A"


def test_visualization_mode_stays_read_only_until_expiration_is_processed(monkeypatch):
    session = {"connection": "OPS", "username": "daniel", "establishment": 1}
    access_logging.start_audit_access(
        FakeConnection(), session, 28, "V", 731, "test-client-view-expired"
    )
    stale_heartbeat = time.time() - access_logging.ACCESS_EXPIRATION_SECONDS - 1
    monkeypatch.setattr(
        access_logging,
        "_get_record_state",
        lambda _record: ("CLOSING", stale_heartbeat),
    )

    assert access_logging.get_audit_access_mode(session, 28) == "V"

    monkeypatch.setattr(
        access_logging,
        "_get_record_state",
        lambda _record: ("CLOSED_TIMEOUT", stale_heartbeat),
    )
    assert access_logging.get_audit_access_mode(session, 28) == ""


def test_sweeper_sends_exit_after_sixty_minutes(monkeypatch):
    db_connection = FakeConnection()
    session = {"connection": "OPS", "username": "daniel", "establishment": 1}
    access_logging.start_audit_access(
        db_connection, session, 31, "A", 731, "test-client-3"
    )
    record = access_logging.get_session_audit_access_record(
        session, 31, "test-client-3"
    )
    _, last_heartbeat = access_logging._get_record_state(record)
    expired_at = last_heartbeat + access_logging.ACCESS_EXPIRATION_SECONDS + 1
    calls = []

    @contextmanager
    def fake_user_connection(_record):
        yield db_connection

    monkeypatch.setattr(access_logging, "_new_user_connection", fake_user_connection)
    monkeypatch.setattr(
        access_logging,
        "_call_access_log_procedure",
        lambda _connection, _record, action: calls.append(action),
    )

    assert access_logging.expire_stale_audit_accesses(expired_at) == 1
    assert calls == ["S"]
    assert access_logging._get_record_state(record)[0] == "CLOSED_TIMEOUT"


def test_sweeper_recovers_a_close_interrupted_by_backend_shutdown(monkeypatch):
    db_connection = FakeConnection()
    session = {"connection": "OPS", "username": "daniel", "establishment": 1}
    access_logging.start_audit_access(
        db_connection, session, 32, "A", 731, "test-client-recovery"
    )
    record = access_logging.get_session_audit_access_record(
        session, 32, "test-client-recovery"
    )
    assert access_logging._claim_close(record)
    recovery_time = time.time() + 2 * access_logging.ACCESS_SWEEP_INTERVAL_SECONDS + 1
    calls = []

    @contextmanager
    def fake_user_connection(_record):
        yield db_connection

    monkeypatch.setattr(access_logging, "_new_user_connection", fake_user_connection)
    monkeypatch.setattr(
        access_logging,
        "_call_access_log_procedure",
        lambda _connection, _record, action: calls.append(action),
    )

    assert access_logging.expire_stale_audit_accesses(recovery_time) == 1
    assert calls == ["S"]
    assert access_logging._get_record_state(record)[0] == "CLOSED_RECOVERY"


def test_heartbeat_reopens_with_same_access_type_after_timeout(monkeypatch):
    db_connection = FakeConnection()
    session = {"connection": "OPS", "username": "daniel", "establishment": 1}
    access_logging.start_audit_access(
        db_connection, session, 42, "V", None, "test-client-4"
    )
    record = access_logging.get_session_audit_access_record(
        session, 42, "test-client-4"
    )
    calls = []

    monkeypatch.setattr(
        access_logging,
        "_call_record_procedure",
        lambda _record, action: calls.append(action),
    )
    access_logging._mark_closed(record, "CLOSED_TIMEOUT")

    result = access_logging.heartbeat_audit_access(session, 42, "test-client-4")

    assert calls == ["E"]
    assert result == {"active": True, "reopened": True, "accessType": "V"}
    assert access_logging._get_record_state(record)[0] == "OPEN"


def test_exit_sends_same_group_and_access_type_as_entry():
    db_connection = FakeConnection()
    session = {"connection": "OPS", "username": "daniel", "establishment": 1}
    access_logging.start_audit_access(
        db_connection, session, 51, "V", 902, "test-client-exit"
    )

    assert access_logging.end_audit_access(
        db_connection, session, 51, "test-client-exit"
    ) == {"closed": True}

    entry_call, exit_call = db_connection.fake_cursor.calls
    assert entry_call[1][:6] == [51, 902, "V", "E", "daniel", 1]
    assert exit_call[1][:6] == [51, 902, "V", "S", "daniel", 1]
    assert access_logging.get_audit_access_mode(session, 51) == ""


def test_exit_does_not_race_another_worker_already_closing_the_record(monkeypatch):
    db_connection = FakeConnection()
    session = {"connection": "OPS", "username": "daniel", "establishment": 1}
    access_logging.start_audit_access(
        db_connection, session, 53, "A", 902, "test-client-race"
    )
    states = iter([("OPEN", 1), ("CLOSING", 1)])
    monkeypatch.setattr(
        access_logging, "_get_record_state", lambda _record: next(states)
    )
    monkeypatch.setattr(access_logging, "_claim_close", lambda _record: False)

    assert access_logging.end_audit_access(
        db_connection, session, 53, "test-client-race"
    ) == {"closed": True}
    assert [call[1][3] for call in db_connection.fake_cursor.calls] == ["E"]


def test_entry_compensates_oracle_log_if_local_presence_fails(monkeypatch):
    db_connection = FakeConnection()
    session = {"connection": "OPS", "username": "daniel", "establishment": 1}

    def fail_saving_presence(*_args):
        raise RuntimeError("SQLite indisponível")

    monkeypatch.setattr(access_logging, "_save_open_record", fail_saving_presence)

    with pytest.raises(RuntimeError, match="SQLite indisponível"):
        access_logging.start_audit_access(
            db_connection, session, 52, "A", 902, "test-client-error"
        )

    assert [call[1][3] for call in db_connection.fake_cursor.calls] == ["E", "S"]


def test_logout_still_closes_oracle_access_when_local_presence_is_unavailable(
    monkeypatch,
):
    db_connection = FakeConnection()
    session = {
        "connection": "OPS",
        "username": "daniel",
        "establishment": 1,
        access_logging.AUDIT_ACCESS_RECORDS_KEY: {
            "54:test-client-logout": {
                "connection_name": "OPS",
                "analysis_sequence": 54,
                "group_sequence": None,
                "access_type": "V",
                "username": "daniel",
                "establishment": 1,
                "profile_code": None,
            }
        },
    }

    def unavailable(*_args):
        raise access_logging.sqlite3.OperationalError("SQLite indisponível")

    @contextmanager
    def fake_user_connection(_record):
        yield db_connection

    monkeypatch.setattr(access_logging, "_get_record_state", unavailable)
    monkeypatch.setattr(access_logging, "_new_user_connection", fake_user_connection)

    access_logging.end_session_audit_accesses(session)

    assert [call[1][3] for call in db_connection.fake_cursor.calls] == ["S"]
    assert session[access_logging.AUDIT_ACCESS_RECORDS_KEY] == {}
