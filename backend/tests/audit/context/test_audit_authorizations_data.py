from app.services.audit.context.audit_authorizations_data import (
    get_audit_authorizations,
)


class FakeCursor:
    def __init__(self, rows):
        self.rows = list(rows)
        self.closed = False
        self.procedure = None

    def var(self, _type):
        return FakeVariable()

    def callproc(self, procedure, parameters):
        self.procedure = procedure
        self.parameters = parameters
        parameters[-1].setvalue(0, self)

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeVariable:
    def setvalue(self, _position, value):
        self.value = value

    def getvalue(self):
        return self.value


class FakeConnection:
    def __init__(self, cursor):
        self.cursor_instance = cursor

    def cursor(self):
        return self.cursor_instance


def test_get_audit_authorizations_maps_display_guide_and_linked_request():
    cursor = FakeCursor(
        [
            ("S", "GUIA-330", 88, None, None, None, "Lote 17", None),
            ("N", "GUIA-331", 99, None, None, None, "Lote 18", None),
        ]
    )

    result = get_audit_authorizations(FakeConnection(cursor), 9795)

    assert [(item["guideNumber"], item["requestNumber"]) for item in result] == [
        ("GUIA-330", "88"),
        ("GUIA-331", "99"),
    ]
    assert cursor.procedure == "INTERFACE_AUDITORIA_AUTORIZACOES_PCK.OBTER_AUTORIZACOES_FICHA"
    assert cursor.parameters[0] == 9795
    assert cursor.closed is True


def test_get_audit_authorizations_does_not_expose_internal_guide_sequence():
    cursor = FakeCursor([("S", None, 88, None, None, None, "Lote 17", None)])

    result = get_audit_authorizations(FakeConnection(cursor), 9795)

    assert result[0]["guideNumber"] == ""
    assert "guideSequence" not in result[0]
    assert cursor.closed is True
