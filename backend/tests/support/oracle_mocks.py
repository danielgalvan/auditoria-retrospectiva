"""Doubles reutilizáveis para serviços que chamam packages Oracle."""


class FakeResultCursor:
    def __init__(self, rows=()):
        self.rows = rows
        self.closed = False

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeVariable:
    def __init__(self):
        self.value = None

    def getvalue(self):
        return self.value

    def setvalue(self, _position, value):
        self.value = value


class FakeOracleCursor:
    def __init__(self, rows=(), error=None, callproc_handler=None):
        self.rows = rows
        self.error = error
        self.callproc_handler = callproc_handler
        self.closed = False
        self.calls = []
        self.result_cursor = None

    def var(self, _type):
        return FakeVariable()

    def callproc(self, procedure, parameters):
        self.calls.append((procedure, parameters))
        if self.error:
            raise self.error
        if self.callproc_handler is not None:
            self.callproc_handler(self, procedure, parameters)
        elif parameters and isinstance(parameters[-1], FakeVariable):
            self.result_cursor = FakeResultCursor(self.rows)
            parameters[-1].value = self.result_cursor

    def close(self):
        self.closed = True


class FakeOracleConnection:
    def __init__(self, *cursors):
        self.cursors = list(cursors)
        self.committed = False
        self.rolled_back = False

    def cursor(self):
        return self.cursors.pop(0)

    def commit(self):
        self.committed = True

    def rollback(self):
        self.rolled_back = True
