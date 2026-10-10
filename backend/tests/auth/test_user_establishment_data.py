from app.services.auth.session.user_establishment_data import (
    DEFAULT_ESTABLISHMENT,
    DEFAULT_ESTABLISHMENT_NAME,
    DEFAULT_PROFILE_NAME,
    get_establishment_name,
    get_user_profile_code,
    get_user_establishment,
    get_user_profile_name,
)


class FakeCursor:
    def __init__(self, row):
        self.row = row
        self.closed = False

    def var(self, _):
        self.out = type("O", (), {})()
        self.out.getvalue = lambda: self.out.value
        return self.out

    def callproc(self, name, parameters):
        self.procedure = (name, parameters)
        parameters[-1].value = self.row[0] if self.row else None

    def execute(self, sql, parameters):
        self.sql = sql
        self.parameters = parameters

    def fetchone(self):
        return self.row

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, row):
        self.cursor_instance = FakeCursor(row)

    def cursor(self):
        return self.cursor_instance


def test_get_user_establishment_returns_the_user_default_establishment():
    connection = FakeConnection((12,))

    result = get_user_establishment(connection, "t3590")

    assert result == 12
    assert connection.cursor_instance.procedure[0].endswith("ESTABELECIMENTO")
    assert connection.cursor_instance.closed is True


def test_get_user_establishment_uses_one_when_the_user_has_no_establishment():
    assert (
        get_user_establishment(FakeConnection((None,)), "t3590")
        == DEFAULT_ESTABLISHMENT
    )
    assert (
        get_user_establishment(FakeConnection(None), "t3590") == DEFAULT_ESTABLISHMENT
    )


def test_get_establishment_name_returns_the_fantasy_name():
    assert (
        get_establishment_name(FakeConnection(("Unimed Curitiba",)), 1)
        == "Unimed Curitiba"
    )
    assert get_establishment_name(FakeConnection(None), 1) == DEFAULT_ESTABLISHMENT_NAME


def test_get_user_profile_name_uses_tasy_value_and_fallback():
    connection = FakeConnection(("  Auditor Médico  ",))

    assert get_user_profile_name(connection, "t3590") == "Auditor Médico"
    assert connection.cursor_instance.procedure[0].endswith("NOME_PERFIL")
    assert connection.cursor_instance.procedure[1][0] == "t3590"
    assert connection.cursor_instance.closed is True

    missing_connection = FakeConnection((None,))
    assert get_user_profile_name(missing_connection, "t3590") == DEFAULT_PROFILE_NAME
    assert missing_connection.cursor_instance.closed is True


def test_get_user_profile_code_returns_the_tasy_initial_profile():
    connection = FakeConnection((42,))

    assert get_user_profile_code(connection, "t3590") == 42
    assert connection.cursor_instance.procedure[0].endswith("PERFIL_INICIAL")
    assert connection.cursor_instance.procedure[1][0] == "t3590"
    assert connection.cursor_instance.closed is True


def test_get_user_profile_code_returns_none_when_no_profile_exists():
    connection = FakeConnection((None,))

    assert get_user_profile_code(connection, "t3590") is None
    assert connection.cursor_instance.closed is True
