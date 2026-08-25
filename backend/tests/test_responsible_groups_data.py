from app.services.responsible_groups_data import RESPONSIBLE_GROUPS_SQL, get_responsible_groups


class FakeCursor:
    def __init__(self):
        self.closed = False

    def execute(self, sql, parameters):
        self.sql = sql
        self.parameters = parameters

    def fetchall(self):
        return [(151, "Grupo de Teste")]

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self):
        self.cursor_instance = FakeCursor()

    def cursor(self):
        return self.cursor_instance


def test_get_responsible_groups_uses_the_establishment_from_the_session():
    connection = FakeConnection()

    assert get_responsible_groups(connection, 1) == [{"id": 151, "name": "Grupo de Teste"}]
    assert connection.cursor_instance.sql == RESPONSIBLE_GROUPS_SQL
    assert connection.cursor_instance.parameters == {"cd_estabelecimento": 1}
    assert connection.cursor_instance.closed is True
