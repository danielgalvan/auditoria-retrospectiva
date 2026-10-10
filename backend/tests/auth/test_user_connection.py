import pytest

from app.services.auth.session import user_connection


class FakeCursor:
    def __init__(self, error=None):
        self.closed = False
        self.calls = []
        self.error = error

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))
        if self.error:
            raise self.error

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
    assert connection.cursor_instance.calls == [
        (
            "INTERFACE_AUDITORIA_USUARIO_PCK.INICIALIZAR_CONTEXTO",
            ["t3590", 1, None],
        )
    ]
    assert connection.cursor_instance.closed is True


def test_get_user_connection_closes_connection_when_context_initialization_fails(
    monkeypatch,
):
    connection = FakeConnection()
    connection.cursor_instance.error = RuntimeError("context initialization failed")
    monkeypatch.setattr(user_connection, "get_connection", lambda _: connection)

    with pytest.raises(RuntimeError, match="context initialization failed"):
        user_connection.get_user_connection(
            "OPS_Projetos",
            {"username": "t3590", "establishment": 1},
        )

    assert connection.cursor_instance.closed is True
    assert connection.closed is True


def test_get_user_connection_applies_the_profile_selected_in_the_session(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(user_connection, "get_connection", lambda _: connection)

    result = user_connection.get_user_connection(
        "OPS_Projetos",
        {"username": "t3590", "establishment": 1, "profile_code": 77},
    )

    assert result is connection
    assert connection.cursor_instance.calls[0][1] == ["t3590", 1, 77]
