from app.services.interchange.doctors.interchange_report_doctors import (
    get_interchange_nurse_physician,
    get_interchange_report_doctors,
)


class FakeCursor:
    def __init__(self):
        self.closed = False

    def var(self, *_args, **_kwargs):
        cursor = self

        class Ref:
            def getvalue(inner):
                return cursor

        return Ref()

    def callproc(self, name, parameters):
        self.called = (name, parameters)

    def fetchall(self):
        return [
            ("Dra. Ana", 12, "A"),
            ("Dr. Bruno", 25, "I"),
        ]

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self):
        self.cursor_instance = FakeCursor()

    def cursor(self):
        return self.cursor_instance


def test_get_interchange_report_doctors_returns_the_values_for_autocomplete():
    connection = FakeConnection()

    assert get_interchange_report_doctors(connection) == [
        {"code": "12", "name": "Dra. Ana", "status": "A"},
        {"code": "25", "name": "Dr. Bruno", "status": "I"},
    ]
    assert (
        connection.cursor_instance.called[0]
        == "INTERFACE_CADASTRO_MEDICO_INTERCAMBIO_PCK.OBTER_MEDICOS_HABILITADOS"
    )
    assert connection.cursor_instance.closed is True


class PairCursor:
    def __init__(self, row):
        self.row = row
        self.closed = False
        self.source_closed = False

    def var(self, *_args, **_kwargs):
        cursor = self

        class Ref:
            def getvalue(inner):
                return type(
                    "Result",
                    (),
                    {
                        "fetchone": lambda _: cursor.row,
                        "close": lambda _: setattr(cursor, "source_closed", True),
                    },
                )()

        return Ref()

    def callproc(self, name, parameters):
        self.called = (name, parameters)

    def close(self):
        self.closed = True


class PairConnection:
    def __init__(self, row):
        self.cursor_instance = PairCursor(row)

    def cursor(self):
        return self.cursor_instance


def test_get_nurse_physician_returns_trimmed_pair_and_closes_both_cursors():
    connection = PairConnection(("205", "  Dra. Ana  "))

    assert get_interchange_nurse_physician(connection, "ana") == {
        "code": "205",
        "name": "Dra. Ana",
    }
    assert connection.cursor_instance.called[0] == (
        "INTERFACE_CADASTRO_MEDICO_INTERCAMBIO_PCK.OBTER_MEDICO_PAR_USUARIO"
    )
    assert connection.cursor_instance.called[1][0] == "ana"
    assert connection.cursor_instance.source_closed is True
    assert connection.cursor_instance.closed is True


def test_get_nurse_physician_returns_none_when_pair_or_required_value_is_missing():
    for row in (None, (205, None), (None, "Dra. Ana")):
        connection = PairConnection(row)
        assert get_interchange_nurse_physician(connection, "ana") is None
        assert connection.cursor_instance.source_closed is True
        assert connection.cursor_instance.closed is True
