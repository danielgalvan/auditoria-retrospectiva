from app.services import user_connection


class FakeCursor:
    def __init__(self):
        self.closed = False
        self.commands = []

    def execute(self, sql, parameters=None):
        self.sql = sql
        self.parameters = parameters
        self.commands.append((sql, parameters))

    def var(self, _):
        self.out = type("O", (), {})()
        self.out.getvalue = lambda: self.out.value
        return self.out

    def callproc(self, name, parameters):
        self.commands.append((name, parameters))
        parameters[-1].value = 987

    def fetchone(self):
        return (987,)

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self):
        self.cursor_instance = FakeCursor()
        self.closed = False

    def cursor(self):
        return self.cursor_instance

    def close(self):
        self.closed = True


def test_get_user_connection_initializes_the_tasy_session_context(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(user_connection, "get_connection", lambda _: connection)

    result = user_connection.get_user_connection(
        "OPS_Projetos",
        {"username": "t3590", "establishment": 1},
    )

    assert result is connection
    assert "wheb_usuario_pck.set_nm_usuario" in connection.cursor_instance.sql
    assert connection.cursor_instance.parameters == {
        "username": "t3590",
        "establishment": 1,
        "initial_profile": 987,
    }
    assert [sql for sql, _ in connection.cursor_instance.commands[:3]] == list(
        user_connection.TASY_NLS_STATEMENTS
    )
    assert connection.cursor_instance.closed is True
