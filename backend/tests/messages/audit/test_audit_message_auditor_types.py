from app.services.messages.audit.audit_message_auditor_types import get_audit_message_auditor_types


class FakeCursor:
    def __init__(self):
        self.called = None
        self.closed = False

    def var(self, _type):
        output = type("Output", (), {})()
        output.getvalue = lambda: output.value
        self.output = output
        return output

    def callproc(self, name, parameters):
        self.called = (name, parameters)
        parameters[-1].value = type(
            "Rows",
            (),
            {
                "fetchall": lambda _: [
                    ("1", "Auditor médico"),
                    ("2", "Auditor enfermagem"),
                ],
                "close": lambda _: None,
            },
        )()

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

    assert connection.cursor_instance.called[0] == "INTERFACE_AUDITORIA_MENSAGENS_CATALOGOS_PCK.OBTER_TIPOS_AUDITOR_MENSAGEM"
    assert result == [
        {"value": "1", "label": "Auditor médico"},
        {"value": "2", "label": "Auditor enfermagem"},
    ]
    assert connection.cursor_instance.closed is True
