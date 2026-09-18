from app.services.interchange_report_doctors import get_interchange_report_doctors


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
        == "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_INTERCAMBIO_MEDICOS"
    )
    assert connection.cursor_instance.closed is True
