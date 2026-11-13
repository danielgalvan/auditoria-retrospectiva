import pytest

from app.services.audit.workflow.audit_criteria_finalization import (
    finalize_group_as_manager,
)


class FakeVariable:
    def __init__(self, value):
        self.value = value

    def getvalue(self):
        return self.value


class FakeCursor:
    def __init__(self, response="Finalizado", error=None):
        self.response = response
        self.error = error
        self.calls = []
        self.closed = False

    def var(self, _type, **_kwargs):
        return FakeVariable(self.response)

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))
        if self.error:
            raise self.error

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.fake_cursor = cursor
        self.commits = 0
        self.rollbacks = 0

    def cursor(self):
        return self.fake_cursor

    def commit(self):
        self.commits += 1

    def rollback(self):
        self.rollbacks += 1


def test_finalize_group_calls_native_package_and_commits():
    cursor = FakeCursor("Grupo finalizado")
    connection = FakeConnection(cursor)

    result = finalize_group_as_manager(connection, 9885, 61, "t3590", 1)

    assert result == "Grupo finalizado"
    name, parameters = cursor.calls[0]
    assert name == "INTERFACE_AUDITORIA_ACOES_PCK.FINALIZAR_GESTOR"
    assert parameters[:4] == [9885, 61, "t3590", 1]
    assert parameters[-1].getvalue() == "Grupo finalizado"
    assert connection.commits == 1
    assert connection.rollbacks == 0
    assert cursor.closed


def test_finalize_group_rolls_back_and_rethrows_database_error():
    error = RuntimeError("falha Oracle")
    cursor = FakeCursor(error=error)
    connection = FakeConnection(cursor)

    with pytest.raises(RuntimeError, match="falha Oracle"):
        finalize_group_as_manager(connection, 9885, 61, "t3590", 1)

    assert connection.commits == 0
    assert connection.rollbacks == 1
    assert cursor.closed
