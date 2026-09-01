from app.services.interchange_procedure_origins import (
    INTERCHANGE_PROCEDURE_ORIGINS_SQL,
    get_interchange_procedure_origins,
)


class FakeCursor:
    def __init__(self):
        self.closed = False

    def execute(self, sql):
        self.sql = sql

    def fetchall(self):
        return [("1", "AMB"), ("5", "CBHPM")]

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self):
        self.cursor_instance = FakeCursor()

    def cursor(self):
        return self.cursor_instance


def test_get_interchange_procedure_origins_returns_value_and_label():
    connection = FakeConnection()

    result = get_interchange_procedure_origins(connection)

    assert result == [{"value": "1", "label": "AMB"}, {"value": "5", "label": "CBHPM"}]
    assert connection.cursor_instance.sql == INTERCHANGE_PROCEDURE_ORIGINS_SQL
    assert connection.cursor_instance.closed is True
