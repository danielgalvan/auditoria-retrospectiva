from app.services.provider_search_data import PROVIDER_SEARCH_SQL, search_providers


class FakeCursor:
    def __init__(self, rows):
        self.rows = rows
        self.executed_params = None
        self.closed = False

    def execute(self, _, params):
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


def test_search_providers_uses_the_tasy_view_and_establishment():
    cursor = FakeCursor([(127, "Hospital das Nacoes Ltda")])

    result = search_providers(FakeConnection(cursor), "Hospital das", 1)

    assert result == [{"id": "127", "name": "Hospital das Nacoes Ltda"}]
    assert cursor.executed_params == {"name": "Hospital das", "establishment": 1}
    assert "FROM pls_prestador_pf_pj_v a" in PROVIDER_SEARCH_SQL
    assert "a.cd_estabelecimento = :establishment" in PROVIDER_SEARCH_SQL
    assert "FETCH FIRST 10 ROWS ONLY" in PROVIDER_SEARCH_SQL
    assert cursor.closed is True


def test_search_providers_ignores_text_shorter_than_three_characters():
    connection = FakeConnection(FakeCursor([]))

    assert search_providers(connection, "Ho", 1) == []
    assert connection.cursor_requested is False
