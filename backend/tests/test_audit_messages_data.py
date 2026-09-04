from datetime import datetime

from app.services.audit_messages_data import get_audit_messages


class FakeCursor:
    description = [
        ("SEQUENCE",),
        ("ACCOUNT_NUMBER",),
        ("GENERATED_AT",),
        ("MESSAGE",),
    ]

    def __init__(self):
        self.executed = None
        self.closed = False

    def execute(self, sql, parameters):
        self.executed = (sql, parameters)

    def fetchall(self):
        return [(10, 11157, datetime(2026, 9, 4, 10, 30), "Mensagem teste")]

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self):
        self.cursor_instance = FakeCursor()

    def cursor(self):
        return self.cursor_instance


def test_get_sent_messages_filters_the_selected_account():
    connection = FakeConnection()

    messages = get_audit_messages(connection, 9183, 11157, True, "sent")

    sql, parameters = connection.cursor_instance.executed
    assert "FROM pls_auditoria_envio" in sql
    assert parameters == {
        "audit_number": 9183,
        "account_number": 11157,
        "only_selected_account": "S",
    }
    assert messages[0]["generated_at"] == "2026-09-04T10:30:00"
    assert connection.cursor_instance.closed is True


def test_get_received_messages_can_search_all_accounts_of_the_audit():
    connection = FakeConnection()

    get_audit_messages(connection, 9183, 11157, False, "received")

    sql, parameters = connection.cursor_instance.executed
    assert "FROM pls_auditoria_recebimento" in sql
    assert "conta.nr_seq_analise = :audit_number" in sql
    assert parameters["only_selected_account"] == "N"
