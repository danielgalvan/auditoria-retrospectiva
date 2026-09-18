from app.services import interchange_report_commands as commands


class Var:
    def __init__(self, value=None):
        self.value = value

    def getvalue(self):
        return self.value


class Cursor:
    def __init__(self, values):
        self.values, self.calls, self.closed = values, [], False

    def var(self, *_args, **_kwargs):
        return Var(self.values.pop(0) if self.values else None)

    def callproc(self, name, params):
        self.calls.append((name, params))

    def close(self):
        self.closed = True


class Connection:
    def __init__(self, values):
        self.values = values
        self.cursor_instance = None
        self.committed = False
        self.rolled_back = False

    def cursor(self):
        self.cursor_instance = Cursor(self.values)
        return self.cursor_instance

    def commit(self):
        self.committed = True

    def rollback(self):
        self.rolled_back = True


def test_save_delegates_persistence_and_returns_the_reloaded_report(monkeypatch):
    connection = Connection([None])
    data = {"nr_seq_conta": 7260, "patientName": "Maria"}
    monkeypatch.setattr(
        commands,
        "get_interchange_report_interface",
        lambda *_: {"reportId": "41"},
    )

    saved = commands.save_interchange_report_interface(connection, 1720, data, "t3590")

    assert saved == {"reportId": "41"}
    assert connection.committed is True
    assert (
        connection.cursor_instance.calls[0][0]
        == "INTERFACE_INTERCAMBIO_PCK.SALVAR_RELATORIO"
    )


def test_delete_delegates_to_package():
    connection = Connection(["S"])

    assert commands.delete_interchange_report_interface(connection, 1720, 7260) is True
    assert connection.committed is True
    assert (
        connection.cursor_instance.calls[0][0]
        == "INTERFACE_INTERCAMBIO_PCK.EXCLUIR_RELATORIO"
    )
