from app.services.audit_message_auditor_types import get_audit_message_auditor_types


class FakeCursor:
    def __init__(self):
        self.sql = None
        self.closed = False

    def execute(self, sql):
        self.sql = sql

    def fetchall(self):
        return [("1", "Auditor médico"), ("2", "Auditor enfermagem")]

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self):
        self.cursor_instance = FakeCursor()

    def cursor(self):
        return self.cursor_instance


def test_get_audit_message_auditor_types_reads_domain_18108():
    connection = FakeConnection()

    result = get_audit_message_auditor_types(connection)

    assert "cd_dominio = 18108" in connection.cursor_instance.sql
    assert result == [
        {"value": "1", "label": "Auditor médico"},
        {"value": "2", "label": "Auditor enfermagem"},
    ]
    assert connection.cursor_instance.closed is True
