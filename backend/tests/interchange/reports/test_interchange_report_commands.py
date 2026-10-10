import pytest

from app.services.interchange.reports import interchange_report_commands as commands


class Var:
    def __init__(self, value=None):
        self.value = value

    def getvalue(self):
        return self.value


class Cursor:
    def __init__(self, values, failure=None):
        self.values, self.calls, self.closed = values, [], False
        self.failure = failure

    def var(self, *_args, **_kwargs):
        return Var(self.values.pop(0) if self.values else None)

    def callproc(self, name, params):
        self.calls.append((name, params))
        if self.failure is not None:
            raise self.failure

    def close(self):
        self.closed = True


class Connection:
    def __init__(self, values, failure=None):
        self.values = values
        self.failure = failure
        self.cursor_instance = None
        self.committed = False
        self.rolled_back = False

    def cursor(self):
        self.cursor_instance = Cursor(self.values, self.failure)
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
    assert connection.cursor_instance.closed is True


def test_delete_delegates_to_package():
    connection = Connection(["S"])

    assert commands.delete_interchange_report_interface(connection, 1720, 7260) is True
    assert connection.committed is True
    assert (
        connection.cursor_instance.calls[0][0]
        == "INTERFACE_INTERCAMBIO_PCK.EXCLUIR_RELATORIO"
    )
    assert connection.cursor_instance.closed is True


def test_delete_returns_false_when_oracle_reports_no_existing_report():
    connection = Connection(["N"])

    deleted = commands.delete_interchange_report_interface(connection, 1720, 7260)

    assert deleted is False
    assert connection.committed is True
    assert connection.cursor_instance.closed is True


@pytest.mark.parametrize("operation", ["save", "delete"])
def test_report_persistence_rolls_back_and_closes_cursor_when_oracle_fails(operation):
    failure = RuntimeError("falha no package Oracle")
    connection = Connection([None], failure=failure)

    with pytest.raises(RuntimeError, match="falha no package Oracle") as error:
        if operation == "save":
            commands.save_interchange_report_interface(
                connection,
                1720,
                {"nr_seq_conta": 7260, "patientName": "Maria"},
                "t3590",
            )
        else:
            commands.delete_interchange_report_interface(connection, 1720, 7260)

    assert error.value is failure
    assert connection.rolled_back is True
    assert connection.committed is False
    assert connection.cursor_instance.closed is True
