from app.services.interchange_procedures import (
    INTERCHANGE_PROCEDURES_SQL,
    search_interchange_procedures,
)


class FakeCursor:
    def __init__(self):
        self.closed = False

    def execute(self, sql, parameters):
        self.sql = sql
        self.parameters = parameters

    def fetchall(self):
        return [("30701015", "Abdominal Ou Hipogástrico")]

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self):
        self.cursor_instance = FakeCursor()

    def cursor(self):
        return self.cursor_instance


def test_search_interchange_procedures_filters_by_origin_and_term():
    connection = FakeConnection()

    result = search_interchange_procedures(connection, "5", "Abdominal")

    assert result == [{"code": "30701015", "description": "Abdominal Ou Hipogástrico"}]
    assert connection.cursor_instance.sql == INTERCHANGE_PROCEDURES_SQL
    assert connection.cursor_instance.parameters == {"ie_origem_proced": "5", "term": "Abdominal"}
    assert connection.cursor_instance.closed is True
