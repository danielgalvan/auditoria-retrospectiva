from app.services.audit_occurrences_data import (
    activate_audit_occurrences,
    get_audit_occurrences,
)


class FakeCursor:
    def __init__(self, rows=None):
        self.rows = rows or []
        self.procedure = None
        self.parameters = None
        self.closed = False

    def callproc(self, procedure, parameters):
        self.procedure = procedure
        self.parameters = parameters
        if procedure.endswith("OBTER_OCORRENCIAS"):
            parameters[-1].value = self

    def var(self, _):
        self.value = None
        return self

    def getvalue(self):
        return self.value

    def execute(self, sql, parameters):
        self.sql = sql
        self.parameters = parameters

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self._cursor = cursor

    def cursor(self):
        return self._cursor


def test_activate_occurrences_uses_tasy_account_context():
    cursor = FakeCursor()

    activate_audit_occurrences(FakeConnection(cursor), 1726, 1992, "t3590")

    assert cursor.procedure == "pls_gerar_w_analise_glosa_ocor"
    assert cursor.parameters == [1726, 1992, None, None, None, None, None, "t3590"]
    assert cursor.closed is True


def test_get_occurrences_reads_status_and_description_for_selected_account():
    cursor = FakeCursor([("Pendente de análise", "Guia inválida")])

    result = get_audit_occurrences(FakeConnection(cursor), 1726, 1992)

    assert result == [{"status": "Pendente de análise", "description": "Guia inválida"}]
    assert cursor.procedure.endswith("OBTER_OCORRENCIAS")
    assert cursor.closed is True
