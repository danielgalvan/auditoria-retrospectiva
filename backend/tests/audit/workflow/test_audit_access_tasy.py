from app.services.audit.workflow import audit_access_tasy


class FakeVariable:
    pass


class FakeCursor:
    def __init__(self):
        self.variable = FakeVariable()
        self.calls = []
        self.closed = False

    def var(self, oracle_type):
        self.calls.append(("var", oracle_type))
        return self.variable

    def callproc(self, name, parameters):
        self.calls.append(("callproc", name, parameters))

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self):
        self.fake_cursor = FakeCursor()

    def cursor(self):
        return self.fake_cursor


def test_make_access_record_normalizes_session_and_optional_group():
    record = audit_access_tasy.make_access_record(
        {
            "connection": "OPS",
            "username": " t3590 ",
            "establishment": "1",
            "profile_code": "ADM",
        },
        "3702",
        "V",
        "62",
    )

    assert record == {
        "connection_name": "OPS",
        "analysis_sequence": 3702,
        "group_sequence": 62,
        "access_type": "V",
        "username": "t3590",
        "establishment": 1,
        "profile_code": "ADM",
    }
    assert audit_access_tasy.make_access_record(
        {"connection": "OPS", "username": "t3590"}, 9, "A", None
    )["group_sequence"] is None


def test_call_access_log_procedure_binds_context_and_always_closes_cursor():
    connection = FakeConnection()
    record = {
        "analysis_sequence": 3702,
        "group_sequence": 62,
        "access_type": "A",
        "username": "t3590",
        "establishment": 1,
    }

    audit_access_tasy.call_access_log_procedure(connection, record, "E")

    cursor = connection.fake_cursor
    assert cursor.calls[1][0:2] == ("callproc", "PLS_GRAVAR_LOG_ACESSO_ANALISE")
    assert cursor.calls[1][2][:6] == [3702, 62, "A", "E", "t3590", 1]
    assert cursor.calls[1][2][6] is cursor.variable
    assert cursor.closed


def test_call_access_log_procedure_closes_cursor_after_tasy_error():
    connection = FakeConnection()

    def fail(*_args):
        raise RuntimeError("Tasy indisponível")

    connection.fake_cursor.callproc = fail
    record = {
        "analysis_sequence": 3702,
        "group_sequence": None,
        "access_type": "V",
        "username": "t3590",
        "establishment": 1,
    }
    try:
        audit_access_tasy.call_access_log_procedure(connection, record, "S")
    except RuntimeError as error:
        assert str(error) == "Tasy indisponível"
    else:
        raise AssertionError("A exceção da procedure deveria ser propagada")

    assert connection.fake_cursor.closed
