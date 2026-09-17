from datetime import datetime

from app.services.audit_messages_data import (
    create_sent_response_for_received_message,
    get_audit_messages,
    get_received_audit_message_logs,
    get_sent_audit_message_logs,
)


class FakeCursor:
    description = [
        ("SEQUENCE",),
        ("ACCOUNT_NUMBER",),
        ("GENERATED_AT",),
        ("MESSAGE",),
    ]

    def __init__(self):
        self.called = None
        self.closed = False

    def var(self, *_args, **_kwargs):
        class Ref:
            def getvalue(inner):
                return self.source
        return Ref()

    def callproc(self, name, parameters):
        self.called = (name, parameters)
        self.source = FakeResult(self.fetchall())

    def fetchall(self):
        return [(10, 11157, datetime(2026, 9, 4, 10, 30), "Mensagem teste")]

    def close(self):
        self.closed = True


class FakeResult:
    description = [("SEQUENCE",), ("ACCOUNT_NUMBER",), ("GENERATED_AT",), ("MESSAGE",)]

    def __init__(self, rows):
        self.rows = rows

    def fetchall(self):
        return self.rows

    def close(self):
        pass


class FakeConnection:
    def __init__(self):
        self.cursor_instance = FakeCursor()

    def cursor(self):
        return self.cursor_instance


class ProcedureCursor:
    def __init__(self):
        self.called = None
        self.closed = False

    def callproc(self, name, parameters):
        self.called = (name, parameters)

    def close(self):
        self.closed = True


class ProcedureConnection:
    def __init__(self):
        self.cursor_instance = ProcedureCursor()

    def cursor(self):
        return self.cursor_instance


def test_get_sent_messages_filters_the_selected_account():
    connection = FakeConnection()

    messages = get_audit_messages(connection, 9183, 11157, True, "sent")

    assert connection.cursor_instance.called[0] == "INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.OBTER"
    assert connection.cursor_instance.called[1] == [9183, 11157, "S", "sent", connection.cursor_instance.called[1][-1]]
    assert messages[0]["generated_at"] == "2026-09-04T10:30:00"
    assert connection.cursor_instance.closed is True


def test_get_received_messages_can_search_all_accounts_of_the_audit():
    connection = FakeConnection()

    get_audit_messages(connection, 9183, 11157, False, "received")

    assert connection.cursor_instance.called[0] == "INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.OBTER"
    assert connection.cursor_instance.called[1][:4] == [9183, 11157, "N", "received"]


def test_create_response_calls_the_tasy_procedure_with_the_session_context():
    connection = ProcedureConnection()

    create_sent_response_for_received_message(connection, 1365, "t3590", 1)

    assert connection.cursor_instance.called == (
        "INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.RESPONDER",
        [1365, "t3590", 1],
    )
    assert connection.cursor_instance.closed is True


def test_get_sent_message_logs_groups_logs_by_transmission():
    class LogCursor(FakeCursor):
        def fetchall(self):
            return [
                (104, "E", datetime(2026, 9, 9, 10, 57), "t3590", "Teste", 201, datetime(2026, 9, 9, 10, 57), "Erro: teste"),
                (104, "E", datetime(2026, 9, 9, 10, 57), "t3590", "Teste", 200, datetime(2026, 9, 9, 10, 56), "JSON anterior"),
            ]

    class LogConnection:
        def __init__(self):
            self.cursor_instance = LogCursor()

        def cursor(self):
            return self.cursor_instance

    logs = get_sent_audit_message_logs(LogConnection(), 1104)

    assert len(logs) == 1
    assert logs[0]["sequence"] == 104
    assert len(logs[0]["logs"]) == 2
    assert logs[0]["logs"][0]["content"] == "Erro: teste"


def test_get_received_message_logs_uses_the_received_transmission_tables():
    connection = FakeConnection()
    connection.cursor_instance.fetchall = lambda: []

    get_received_audit_message_logs(connection, 1365)

    assert connection.cursor_instance.called[0] == "INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.OBTER_LOGS"
    assert connection.cursor_instance.called[1][:2] == [1365, "received"]
