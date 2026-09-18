from app.services.audit_messages_commands import (
    create_sent_response_for_received_message,
    delete_sent_audit_message,
    update_sent_audit_message,
)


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
        self.committed = False

    def cursor(self):
        return self.cursor_instance

    def commit(self):
        self.committed = True


def test_create_response_calls_the_tasy_procedure_with_the_session_context():
    connection = ProcedureConnection()

    create_sent_response_for_received_message(connection, 1365, "t3590", 1)

    assert connection.cursor_instance.called == (
        "INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.RESPONDER",
        [1365, "t3590", 1],
    )
    assert connection.cursor_instance.closed is True


def test_update_and_delete_sent_messages_commit_the_oracle_command():
    update_connection = ProcedureConnection()
    delete_connection = ProcedureConnection()

    update_sent_audit_message(update_connection, 104, {"message": "Teste"}, "t3590")
    delete_sent_audit_message(delete_connection, 104)

    assert update_connection.cursor_instance.called == (
        "INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.ALTERAR",
        [104, '{"message": "Teste"}', "t3590"],
    )
    assert update_connection.committed is True
    assert delete_connection.cursor_instance.called == (
        "INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.EXCLUIR",
        [104],
    )
    assert delete_connection.committed is True
