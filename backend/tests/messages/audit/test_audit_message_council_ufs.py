from app.services.messages.audit.audit_message_council_ufs import get_audit_message_council_ufs


class FakeCursor:
    def __init__(self):
        self.called = None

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
            {"fetchall": lambda _: [("PR", "Paraná")], "close": lambda _: None},
        )()

    def close(self):
        pass


class FakeConnection:
    def __init__(self):
        self.cursor_instance = FakeCursor()

    def cursor(self):
        return self.cursor_instance


def test_get_audit_message_council_ufs_reads_domain_50():
    connection = FakeConnection()

    result = get_audit_message_council_ufs(connection)

    assert connection.cursor_instance.called[0] == "INTERFACE_AUDITORIA_MENSAGENS_CATALOGOS_PCK.OBTER_UFS_CONSELHO_MENSAGEM"
    assert result == [{"value": "PR", "label": "Paraná"}]
