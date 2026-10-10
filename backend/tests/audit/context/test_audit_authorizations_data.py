from app.services.audit.context.audit_authorizations_data import (
    get_account_guide_number,
    get_audit_authorizations,
)


class FakeResultCursor:
    def __init__(self, rows):
        self.rows = list(rows)
        self.closed = False

    def fetchall(self):
        return self.rows

    def fetchone(self):
        return self.rows.pop(0) if self.rows else None

    def close(self):
        self.closed = True


class FakeVariable:
    def __init__(self, value=None):
        self.value = value

    def getvalue(self):
        return self.value


class FakeCursor:
    def __init__(self, outputs):
        self.outputs = list(outputs)
        self.closed = False
        self.calls = []

    def var(self, _type):
        return FakeVariable()

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))
        parameters[-1].value = self.outputs.pop(0)

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.cursor_instance = cursor

    def cursor(self):
        return self.cursor_instance


def test_get_audit_authorizations_closes_its_result_cursor():
    source = FakeResultCursor([("S", 330, 88, None, None, None, "Lote 17", None)])
    cursor = FakeCursor([source])

    result = get_audit_authorizations(FakeConnection(cursor), 9795)

    assert len(result) == 1
    assert (
        cursor.calls[0][0]
        == "INTERFACE_AUDITORIA_AUTORIZACOES_PCK.OBTER_ANALISE"
    )
    assert cursor.calls[0][1][0] == 9795
    assert source.closed is True
    assert cursor.closed is True


def test_get_account_guide_number_accepts_ref_cursor_and_closes_it():
    source = FakeResultCursor([(7260,)])
    cursor = FakeCursor([source])

    result = get_account_guide_number(FakeConnection(cursor), 1720, 7260)

    assert result == 7260
    assert source.closed is True
    assert cursor.closed is True
