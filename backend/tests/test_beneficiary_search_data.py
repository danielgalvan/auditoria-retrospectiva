from app.services.beneficiary_search_data import (
    BENEFICIARY_SEARCH_SQL,
    search_beneficiaries,
)


class FakeCursor:
    def __init__(self, rows):
        self.rows = rows
        self.executed_sql = None
        self.executed_params = None
        self.closed = False

    def execute(self, sql, params):
        self.executed_sql = sql
        self.executed_params = params

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.cursor_instance = cursor
        self.cursor_requested = False

    def cursor(self):
        self.cursor_requested = True
        return self.cursor_instance


def test_search_beneficiaries_returns_name_and_internal_code():
    cursor = FakeCursor([(18, "Anne Karolline Lamana de Souza"), (19, "Anne Souza")])

    result = search_beneficiaries(FakeConnection(cursor), "Anne")

    assert result == [
        {"id": "18", "name": "Anne Karolline Lamana de Souza"},
        {"id": "19", "name": "Anne Souza"},
    ]
    assert cursor.executed_sql == BENEFICIARY_SEARCH_SQL
    assert cursor.executed_params == {"name": "Anne"}
    assert "elimina_acentuacao(:name)" in BENEFICIARY_SEARCH_SQL
    assert "elimina_acentuacao(:name) || '%'" in BENEFICIARY_SEARCH_SQL
    assert "FETCH FIRST 10 ROWS ONLY" in BENEFICIARY_SEARCH_SQL
    assert cursor.closed is True


def test_search_beneficiaries_ignores_text_shorter_than_three_characters():
    cursor = FakeCursor([])
    connection = FakeConnection(cursor)

    assert search_beneficiaries(connection, "An") == []
    assert connection.cursor_requested is False
