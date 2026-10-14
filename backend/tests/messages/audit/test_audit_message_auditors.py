from app.services.messages.audit.audit_message_auditors import search_audit_message_auditors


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
                "fetchall": lambda _: [(1, "José da Silva", "12345", "PR")],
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


def test_search_audit_message_auditors_searches_by_name_or_person_code():
    connection = FakeConnection()

    result = search_audit_message_auditors(connection, " José ")

    name, parameters = connection.cursor_instance.called
    assert name == "INTERFACE_AUDITORIA_MENSAGENS_CATALOGOS_PCK.PESQUISAR_AUDITORES_MENSAGEM"
    assert parameters[0] == "José"
    assert result == [
        {
            "value": "1",
            "label": "José da Silva",
            "councilNumber": "12345",
            "councilUf": "PR",
        }
    ]
    assert connection.cursor_instance.closed is True
