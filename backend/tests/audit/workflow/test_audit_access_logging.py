from contextlib import contextmanager
import time

import pytest

from app.services.audit.workflow import audit_access_logging as access_logging
from app.services.audit.workflow import audit_access_presence_store as access_store


class FakeCursor:
    def __init__(self):
        self.calls = []
        self.closed = False
        self.error = None

    def var(self, _type):
        return object()

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))
        if self.error:
            raise self.error

    def close(self):
        self.closed = True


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

    assert access_store._database_path() == (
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


def test_sweeper_sends_exit_after_thirty_minutes(monkeypatch):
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

    monkeypatch.setattr(
        access_logging, "get_user_connection", lambda *_args: db_connection
    )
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


def test_start_rejects_an_access_type_outside_the_oracle_contract():
    db_connection = FakeConnection()

    with pytest.raises(ValueError, match="Tipo de acesso inválido"):
        access_logging.start_audit_access(
            db_connection,
            {"connection": "OPS", "username": "daniel"},
            61,
            "R",
            None,
            "invalid-type",
        )

    assert db_connection.fake_cursor.calls == []


def test_access_mode_falls_back_to_the_session_value_when_sqlite_is_unavailable(
    monkeypatch,
):
    session = {access_logging.AUDIT_ACCESS_MODES_KEY: {"62": "A"}}
    session[access_logging.AUDIT_ACCESS_RECORDS_KEY] = {
        "62:client": {"analysis_sequence": 62, "access_type": "V"}
    }
    monkeypatch.setattr(
        access_logging,
        "_get_record_state",
        lambda _record: (_ for _ in ()).throw(
            access_logging.sqlite3.OperationalError("SQLite indisponível")
        ),
    )

    assert access_logging.get_audit_access_mode(session, 62) == "A"


def test_visualization_mode_overrides_editability_only_for_active_view_access():
    editability = {"readOnly": False, "message": ""}
    session = {"connection": "OPS", "username": "daniel", "establishment": 1}
    access_logging.start_audit_access(
        FakeConnection(), session, 63, "V", None, "view-mode"
    )

    result = access_logging.apply_audit_access_mode(editability, session, 63)

    assert result == {
        "readOnly": True,
        "message": "Esta análise está em modo de visualização.",
        "reasonCode": "MODO_VISUALIZACAO",
    }
    assert editability == {"readOnly": False, "message": ""}
    assert (
        access_logging.apply_audit_access_mode(editability, session, 64) is editability
    )


def test_heartbeat_without_record_and_with_a_close_in_progress_is_inactive(monkeypatch):
    session = {access_logging.AUDIT_ACCESS_RECORDS_KEY: {}}
    assert access_logging.heartbeat_audit_access(session, 64, "missing") == {
        "active": False,
        "reopened": False,
    }

    record = {"analysis_sequence": 64, "access_type": "A"}
    session[access_logging.AUDIT_ACCESS_RECORDS_KEY]["64:closing"] = record
    monkeypatch.setattr(
        access_logging, "_get_record_state", lambda _record: ("CLOSING", 1)
    )

    assert access_logging.heartbeat_audit_access(session, 64, "closing") == {
        "active": False,
        "pending": True,
        "reopened": False,
    }


def test_heartbeat_does_not_reopen_an_explicitly_closed_access(monkeypatch):
    record = {"analysis_sequence": 65, "access_type": "A"}
    session = {access_logging.AUDIT_ACCESS_RECORDS_KEY: {"65:closed": record}}
    monkeypatch.setattr(
        access_logging, "_get_record_state", lambda _record: ("CLOSED_EXPLICIT", 1)
    )

    assert access_logging.heartbeat_audit_access(session, 65, "closed") == {
        "active": False,
        "reopened": False,
    }


def test_stale_heartbeat_closes_and_reopens_the_same_access(monkeypatch):
    session = {"connection": "OPS", "username": "daniel", "establishment": 1}
    access_logging.start_audit_access(FakeConnection(), session, 66, "A", 902, "stale")
    record = access_logging.get_session_audit_access_record(session, 66, "stale")
    _, last_heartbeat = access_logging._get_record_state(record)
    calls = []
    monkeypatch.setattr(access_logging.time, "time", lambda: last_heartbeat + 10_000)
    monkeypatch.setattr(
        access_logging,
        "_call_record_procedure",
        lambda _record, action: calls.append(action),
    )

    result = access_logging.heartbeat_audit_access(session, 66, "stale")

    assert result == {"active": True, "reopened": True, "accessType": "A"}
    assert calls == ["S", "E"]
    assert access_logging._get_record_state(record)[0] == "OPEN"


def test_stale_heartbeat_restores_presence_when_oracle_exit_fails(monkeypatch):
    session = {"connection": "OPS", "username": "daniel", "establishment": 1}
    access_logging.start_audit_access(
        FakeConnection(), session, 67, "A", 902, "failed-close"
    )
    record = access_logging.get_session_audit_access_record(session, 67, "failed-close")
    _, last_heartbeat = access_logging._get_record_state(record)
    monkeypatch.setattr(access_logging.time, "time", lambda: last_heartbeat + 10_000)

    def fail_exit(_record, action):
        assert action == "S"
        raise RuntimeError("Oracle indisponível")

    monkeypatch.setattr(access_logging, "_call_record_procedure", fail_exit)

    with pytest.raises(RuntimeError, match="Oracle indisponível"):
        access_logging.heartbeat_audit_access(session, 67, "failed-close")

    assert access_logging._get_record_state(record)[0] == "OPEN"


def test_reopened_heartbeat_compensates_oracle_when_presence_save_fails(monkeypatch):
    session = {"connection": "OPS", "username": "daniel", "establishment": 1}
    access_logging.start_audit_access(
        FakeConnection(), session, 68, "V", None, "save-fail"
    )
    record = access_logging.get_session_audit_access_record(session, 68, "save-fail")
    access_logging._mark_closed(record, "CLOSED_TIMEOUT")
    calls = []

    def fail_compensating_exit(_record, action):
        calls.append(action)
        if action == "S":
            raise RuntimeError("Oracle indisponível")

    monkeypatch.setattr(
        access_logging,
        "_call_record_procedure",
        fail_compensating_exit,
    )
    monkeypatch.setattr(
        access_logging,
        "_save_open_record",
        lambda *_args: (_ for _ in ()).throw(RuntimeError("SQLite indisponível")),
    )

    with pytest.raises(RuntimeError, match="SQLite indisponível"):
        access_logging.heartbeat_audit_access(session, 68, "save-fail")

    assert calls == ["E", "S"]


def test_exit_without_session_record_is_idempotent():
    session = {access_logging.AUDIT_ACCESS_MODES_KEY: {"69": "A"}}

    assert access_logging.end_audit_access(
        FakeConnection(), session, 69, "missing"
    ) == {"closed": False}
    assert session[access_logging.AUDIT_ACCESS_MODES_KEY] == {}


def test_exit_closes_oracle_when_local_presence_record_was_lost(monkeypatch):
    db_connection = FakeConnection()
    session = {"connection": "OPS", "username": "daniel", "establishment": 1}
    access_logging.start_audit_access(db_connection, session, 70, "V", None, "lost")
    monkeypatch.setattr(
        access_logging, "_get_record_state", lambda _record: (None, None)
    )

    assert access_logging.end_audit_access(db_connection, session, 70, "lost") == {
        "closed": True
    }
    assert [call[1][3] for call in db_connection.fake_cursor.calls] == ["E", "S"]
    assert session[access_logging.AUDIT_ACCESS_RECORDS_KEY] == {}


def test_exit_reports_when_another_worker_cannot_be_confirmed_as_closing(monkeypatch):
    db_connection = FakeConnection()
    session = {"connection": "OPS", "username": "daniel", "establishment": 1}
    access_logging.start_audit_access(
        db_connection, session, 71, "A", None, "close-race"
    )
    states = iter([("OPEN", 1), ("OPEN", 1)])
    monkeypatch.setattr(
        access_logging, "_get_record_state", lambda _record: next(states)
    )
    monkeypatch.setattr(access_logging, "_claim_close", lambda _record: False)

    with pytest.raises(RuntimeError, match="Não foi possível reservar o encerramento"):
        access_logging.end_audit_access(db_connection, session, 71, "close-race")


def test_logout_closes_open_access_and_clears_session_modes(monkeypatch):
    db_connection = FakeConnection()
    session = {"connection": "OPS", "username": "daniel", "establishment": 1}
    access_logging.start_audit_access(db_connection, session, 72, "A", 902, "logout")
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

    access_logging.end_session_audit_accesses(session)

    assert calls == ["S"]
    assert session[access_logging.AUDIT_ACCESS_RECORDS_KEY] == {}
    assert session[access_logging.AUDIT_ACCESS_MODES_KEY] == {}


def test_logout_closes_access_when_claiming_sqlite_record_fails(monkeypatch):
    db_connection = FakeConnection()
    session = {"connection": "OPS", "username": "daniel", "establishment": 1}
    access_logging.start_audit_access(db_connection, session, 87, "A", 902, "logout-db")
    calls = []

    @contextmanager
    def fake_user_connection(_record):
        yield db_connection

    def fail_claim(_record):
        raise access_logging.sqlite3.OperationalError("SQLite indisponível")

    monkeypatch.setattr(access_logging, "_claim_close", fail_claim)
    monkeypatch.setattr(access_logging, "_new_user_connection", fake_user_connection)
    monkeypatch.setattr(
        access_logging,
        "_call_access_log_procedure",
        lambda _connection, _record, action: calls.append(action),
    )

    access_logging.end_session_audit_accesses(session)

    assert calls == ["S"]
    assert session[access_logging.AUDIT_ACCESS_RECORDS_KEY] == {}


def test_logout_swallows_presence_restore_failure_after_oracle_error(monkeypatch):
    session = {"connection": "OPS", "username": "daniel", "establishment": 1}
    access_logging.start_audit_access(FakeConnection(), session, 88, "A", None, "logout-restore")

    @contextmanager
    def fake_user_connection(_record):
        yield FakeConnection()

    monkeypatch.setattr(access_logging, "_new_user_connection", fake_user_connection)
    monkeypatch.setattr(
        access_logging,
        "_call_access_log_procedure",
        lambda *_args: (_ for _ in ()).throw(RuntimeError("Oracle indisponível")),
    )
    monkeypatch.setattr(
        access_logging,
        "_restore_open_record_state",
        lambda *_args: (_ for _ in ()).throw(
            access_logging.sqlite3.OperationalError("SQLite indisponível")
        ),
    )

    access_logging.end_session_audit_accesses(session)

    assert session[access_logging.AUDIT_ACCESS_RECORDS_KEY] == {}


def test_logout_swallows_failure_to_mark_an_already_closed_record(monkeypatch):
    session = {"connection": "OPS", "username": "daniel", "establishment": 1}
    access_logging.start_audit_access(FakeConnection(), session, 89, "A", None, "logout-closed")
    record = access_logging.get_session_audit_access_record(session, 89, "logout-closed")
    access_logging._mark_closed(record, "CLOSED_TIMEOUT")
    monkeypatch.setattr(
        access_logging,
        "_mark_closed",
        lambda *_args: (_ for _ in ()).throw(
            access_logging.sqlite3.OperationalError("SQLite indisponível")
        ),
    )

    access_logging.end_session_audit_accesses(session)

    assert session[access_logging.AUDIT_ACCESS_RECORDS_KEY] == {}


def test_logout_skips_a_record_already_being_closed(monkeypatch):
    session = {"connection": "OPS", "username": "daniel", "establishment": 1}
    access_logging.start_audit_access(
        FakeConnection(), session, 73, "A", None, "logout-race"
    )
    record = access_logging.get_session_audit_access_record(session, 73, "logout-race")
    assert access_logging._claim_close(record)
    calls = []
    monkeypatch.setattr(
        access_logging,
        "_call_access_log_procedure",
        lambda _connection, _record, action: calls.append(action),
    )

    access_logging.end_session_audit_accesses(session)

    assert calls == []
    assert session[access_logging.AUDIT_ACCESS_RECORDS_KEY] == {}


def test_sweeper_restores_stale_access_after_oracle_failure(monkeypatch):
    session = {"connection": "OPS", "username": "daniel", "establishment": 1}
    access_logging.start_audit_access(
        FakeConnection(), session, 74, "A", None, "sweep-fail"
    )
    record = access_logging.get_session_audit_access_record(session, 74, "sweep-fail")
    _, last_heartbeat = access_logging._get_record_state(record)

    @contextmanager
    def fake_user_connection(_record):
        yield FakeConnection()

    def fail_exit(*_args):
        raise RuntimeError("Oracle indisponível")

    monkeypatch.setattr(access_logging, "_new_user_connection", fake_user_connection)
    monkeypatch.setattr(access_logging, "_call_access_log_procedure", fail_exit)

    assert (
        access_logging.expire_stale_audit_accesses(
            last_heartbeat + access_logging.ACCESS_EXPIRATION_SECONDS + 1
        )
        == 0
    )
    assert access_logging._get_record_state(record)[0] == "OPEN"


def test_connect_adds_closing_timestamp_to_existing_presence_database(
    tmp_path, monkeypatch
):
    database_path = tmp_path / "legacy-presence.sqlite3"
    connection = access_logging.sqlite3.connect(database_path)
    connection.execute("CREATE TABLE audit_access_presence (connection_name TEXT)")
    connection.close()
    monkeypatch.setattr(access_store, "_database_path", lambda: database_path)

    migrated = access_store._connect()

    columns = {
        row[1] for row in migrated.execute("PRAGMA table_info(audit_access_presence)")
    }
    migrated.close()
    assert "closing_since" in columns


def test_managed_connection_rolls_back_errors_and_always_closes(monkeypatch):
    class TransactionConnection:
        committed = False
        rolled_back = False
        closed = False

        def commit(self):
            self.committed = True

        def rollback(self):
            self.rolled_back = True

        def close(self):
            self.closed = True

    connection = TransactionConnection()
    monkeypatch.setattr(access_store, "_connect", lambda: connection)

    with pytest.raises(RuntimeError, match="falha local"):
        with access_store._managed_connection() as managed:
            assert managed is connection
            raise RuntimeError("falha local")

    assert connection.rolled_back
    assert connection.closed
    assert not connection.committed


def test_managed_user_connection_closes_oracle_connection(monkeypatch):
    db_connection = FakeConnection()
    closed = []
    db_connection.close = lambda: closed.append(True)
    record = {
        "connection_name": "OPS_Projetos",
        "username": "daniel",
        "profile_code": 5,
        "establishment": 1,
    }
    monkeypatch.setattr(
        access_logging, "get_user_connection", lambda *_args: db_connection
    )

    with access_logging._new_user_connection(record) as opened:
        assert opened is db_connection

    assert closed == [True]


def test_procedure_cursor_is_closed_even_when_call_fails():
    db_connection = FakeConnection()
    db_connection.fake_cursor.error = RuntimeError("Oracle indisponível")
    record = {
        "analysis_sequence": 75,
        "group_sequence": None,
        "access_type": "A",
        "username": "daniel",
        "establishment": 1,
    }

    with pytest.raises(RuntimeError, match="Oracle indisponível"):
        access_logging._call_access_log_procedure(db_connection, record, "S")

    assert db_connection.fake_cursor.closed


def test_access_mode_discards_records_without_a_heartbeat(monkeypatch):
    session = {
        access_logging.AUDIT_ACCESS_MODES_KEY: {"76": "A"},
        access_logging.AUDIT_ACCESS_RECORDS_KEY: {
            "76:missing-heartbeat": {"analysis_sequence": 76, "access_type": "A"}
        },
    }
    monkeypatch.setattr(
        access_logging, "_get_record_state", lambda _record: ("OPEN", None)
    )

    assert access_logging.get_audit_access_mode(session, 76) == ""
    assert session[access_logging.AUDIT_ACCESS_MODES_KEY] == {}


def test_entry_preserves_local_error_when_compensating_oracle_exit_also_fails(
    monkeypatch,
):
    db_connection = FakeConnection()
    actions = []

    def record_call(_connection, _record, action):
        actions.append(action)
        if action == "S":
            raise RuntimeError("Falha na compensação")

    def fail_saving_presence(*_args):
        raise RuntimeError("SQLite indisponível")

    monkeypatch.setattr(access_logging, "_save_open_record", fail_saving_presence)
    monkeypatch.setattr(access_logging, "_call_access_log_procedure", record_call)

    with pytest.raises(RuntimeError, match="SQLite indisponível"):
        access_logging.start_audit_access(
            db_connection,
            {"connection": "OPS", "username": "daniel"},
            77,
            "A",
            None,
            "compensation-fail",
        )

    assert actions == ["E", "S"]


def test_heartbeat_waits_when_presence_changes_to_closing_during_touch(monkeypatch):
    record = {"analysis_sequence": 78, "access_type": "A"}
    session = {access_logging.AUDIT_ACCESS_RECORDS_KEY: {"78:race": record}}
    states = iter([("OPEN", time.time()), ("CLOSING", time.time())])
    monkeypatch.setattr(
        access_logging, "_get_record_state", lambda _record: next(states)
    )
    monkeypatch.setattr(access_logging, "_touch_open_record", lambda *_args: False)

    assert access_logging.heartbeat_audit_access(session, 78, "race") == {
        "active": False,
        "pending": True,
        "reopened": False,
    }


@pytest.mark.parametrize("next_state", ["CLOSING", "CLOSED_EXPLICIT"])
def test_heartbeat_respects_a_racing_close_claim(monkeypatch, next_state):
    record = {"analysis_sequence": 79, "access_type": "A"}
    session = {access_logging.AUDIT_ACCESS_RECORDS_KEY: {"79:race": record}}
    states = iter(
        [
            ("OPEN", time.time() - access_logging.ACCESS_EXPIRATION_SECONDS - 1),
            (next_state, time.time()),
        ]
    )
    monkeypatch.setattr(
        access_logging, "_get_record_state", lambda _record: next(states)
    )
    monkeypatch.setattr(access_logging, "_claim_close", lambda _record: False)

    result = access_logging.heartbeat_audit_access(session, 79, "race")

    expected = {"active": False, "reopened": False}
    if next_state == "CLOSING":
        expected["pending"] = True
    assert result == expected


def test_exit_restores_presence_when_oracle_rejects_exit(monkeypatch):
    db_connection = FakeConnection()
    session = {"connection": "OPS", "username": "daniel", "establishment": 1}
    access_logging.start_audit_access(
        db_connection, session, 80, "A", None, "exit-fail"
    )

    def fail_exit(_connection, _record, action):
        assert action == "S"
        raise RuntimeError("Oracle indisponível")

    monkeypatch.setattr(access_logging, "_call_access_log_procedure", fail_exit)

    with pytest.raises(RuntimeError, match="Oracle indisponível"):
        access_logging.end_audit_access(db_connection, session, 80, "exit-fail")

    record = access_logging.get_session_audit_access_record(session, 80, "exit-fail")
    assert access_logging._get_record_state(record)[0] == "OPEN"


def test_exit_marks_an_already_timed_out_record_as_explicitly_closed():
    db_connection = FakeConnection()
    session = {"connection": "OPS", "username": "daniel", "establishment": 1}
    access_logging.start_audit_access(
        db_connection, session, 81, "A", None, "timed-out"
    )
    record = access_logging.get_session_audit_access_record(session, 81, "timed-out")
    access_logging._mark_closed(record, "CLOSED_TIMEOUT")

    assert access_logging.end_audit_access(db_connection, session, 81, "timed-out") == {
        "closed": True
    }
    assert access_logging._get_record_state(record)[0] == "CLOSED_EXPLICIT"
    assert [call[1][3] for call in db_connection.fake_cursor.calls] == ["E"]


def test_logout_without_records_is_a_no_op():
    session = {access_logging.AUDIT_ACCESS_MODES_KEY: {"82": "V"}}

    access_logging.end_session_audit_accesses(session)

    assert session[access_logging.AUDIT_ACCESS_MODES_KEY] == {"82": "V"}


def test_logout_skips_a_record_that_another_worker_keeps_open(monkeypatch):
    session = {"connection": "OPS", "username": "daniel", "establishment": 1}
    access_logging.start_audit_access(
        FakeConnection(), session, 83, "A", None, "logout-race"
    )
    monkeypatch.setattr(access_logging, "_claim_close", lambda _record: False)
    monkeypatch.setattr(
        access_logging, "_get_record_state", lambda _record: ("OPEN", time.time())
    )
    monkeypatch.setattr(
        access_logging,
        "_new_user_connection",
        lambda _record: (_ for _ in ()).throw(
            AssertionError("não deveria abrir conexão")
        ),
    )

    access_logging.end_session_audit_accesses(session)

    assert session[access_logging.AUDIT_ACCESS_RECORDS_KEY] == {}


def test_logout_restores_presence_when_oracle_exit_fails(monkeypatch):
    session = {"connection": "OPS", "username": "daniel", "establishment": 1}
    access_logging.start_audit_access(
        FakeConnection(), session, 84, "A", None, "logout-fail"
    )
    record = access_logging.get_session_audit_access_record(session, 84, "logout-fail")

    @contextmanager
    def fake_user_connection(_record):
        yield FakeConnection()

    monkeypatch.setattr(access_logging, "_new_user_connection", fake_user_connection)
    monkeypatch.setattr(
        access_logging,
        "_call_access_log_procedure",
        lambda *_args: (_ for _ in ()).throw(RuntimeError("Oracle indisponível")),
    )

    access_logging.end_session_audit_accesses(session)

    assert session[access_logging.AUDIT_ACCESS_RECORDS_KEY] == {}
    assert access_logging._get_record_state(record)[0] == "OPEN"


def test_recovery_restores_interrupted_close_when_oracle_exit_fails(monkeypatch):
    session = {"connection": "OPS", "username": "daniel", "establishment": 1}
    access_logging.start_audit_access(
        FakeConnection(), session, 85, "V", None, "recover-fail"
    )
    record = access_logging.get_session_audit_access_record(session, 85, "recover-fail")
    assert access_logging._claim_close(record)

    @contextmanager
    def fake_user_connection(_record):
        yield FakeConnection()

    monkeypatch.setattr(access_logging, "_new_user_connection", fake_user_connection)
    monkeypatch.setattr(
        access_logging,
        "_call_access_log_procedure",
        lambda *_args: (_ for _ in ()).throw(RuntimeError("Oracle indisponível")),
    )

    assert (
        access_logging.expire_stale_audit_accesses(
            time.time() + 2 * access_logging.ACCESS_SWEEP_INTERVAL_SECONDS + 1
        )
        == 0
    )
    assert access_logging._get_record_state(record)[0] == "OPEN"


def test_record_procedure_uses_a_temporary_user_connection(monkeypatch):
    db_connection = FakeConnection()
    closed = []
    db_connection.close = lambda: closed.append(True)
    record = {
        "connection_name": "OPS_Projetos",
        "username": "daniel",
        "profile_code": 5,
        "establishment": 1,
        "analysis_sequence": 86,
        "group_sequence": 902,
        "access_type": "V",
    }

    monkeypatch.setattr(
        access_logging, "get_user_connection", lambda *_args: db_connection
    )

    access_logging._call_record_procedure(record, "S")

    assert db_connection.fake_cursor.calls[0][1][:6] == [86, 902, "V", "S", "daniel", 1]
    assert closed == [True]
