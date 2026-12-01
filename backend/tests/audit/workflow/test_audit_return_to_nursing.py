import pytest

from app.services.audit.workflow.audit_return_to_nursing import return_audit_to_nursing


class Cursor:
    def __init__(self, failure=None):
        self.failure = failure
        self.call = None
        self.closed = False

    def callproc(self, name, parameters):
        self.call = (name, parameters)
        if self.failure:
            raise self.failure

    def close(self):
        self.closed = True


class Connection:
    def __init__(self, failure=None):
        self.cursor_instance = Cursor(failure)
        self.committed = False
        self.rolled_back = False

    def cursor(self):
        return self.cursor_instance

    def commit(self):
        self.committed = True

    def rollback(self):
        self.rolled_back = True


def test_return_audit_to_nursing_calls_oracle_and_commits():
    connection = Connection()

    return_audit_to_nursing(connection, 3702, 812, "t3590", 4)

    assert connection.cursor_instance.call == (
        "INTERFACE_AUDITORIA_ACOES_PCK.RETORNAR_ENFERMAGEM",
        [3702, 812, "t3590", 4],
    )
    assert connection.committed is True
    assert connection.rolled_back is False
    assert connection.cursor_instance.closed is True


def test_return_audit_to_nursing_rolls_back_and_closes_cursor_on_error():
    failure = RuntimeError("falha no package Oracle")
    connection = Connection(failure)

    with pytest.raises(RuntimeError, match="falha no package Oracle") as error:
        return_audit_to_nursing(connection, 3702, 812, "t3590", 4)

    assert error.value is failure
    assert connection.committed is False
    assert connection.rolled_back is True
    assert connection.cursor_instance.closed is True
