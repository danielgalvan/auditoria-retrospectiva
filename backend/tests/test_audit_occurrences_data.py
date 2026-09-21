from app.services.audit_occurrences_data import (
    activate_audit_occurrences,
    get_audit_occurrences,
    update_audit_occurrence_status,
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


def test_activate_occurrences_uses_account_context_and_the_glosa_package():
    cursor = FakeCursor()

    activate_audit_occurrences(FakeConnection(cursor), 1726, 1992, 61, "t3590")

    assert cursor.procedure == "INTERFACE_AUDITORIA_GLOSAS_PCK.ATIVAR_OCORRENCIAS"
    assert cursor.parameters == [1726, 1992, 61, None, None, None, None, "t3590"]
    assert cursor.closed is True


def test_activate_occurrences_preserves_parent_procedure_and_participant():
    cursor = FakeCursor()

    activate_audit_occurrences(
        FakeConnection(cursor), 1726, 1992, 61, "t3590", 62442, None, 990
    )

    assert cursor.parameters == [1726, 1992, 61, 62442, None, 990, None, "t3590"]
    assert cursor.closed is True


def test_get_occurrences_reads_status_and_description_for_selected_account():
    cursor = FakeCursor([(81, "A", "Pendente de análise", "Guia inválida")])

    result = get_audit_occurrences(FakeConnection(cursor), 1726, 1992)

    assert result == [
        {
            "id": "81",
            "active": True,
            "status": "Pendente de análise",
            "description": "Guia inválida",
        }
    ]
    assert cursor.procedure.endswith("OBTER_OCORRENCIAS")
    assert cursor.closed is True


def test_update_occurrence_status_delegates_activation_to_the_glosa_package():
    cursor = FakeCursor()

    update_audit_occurrence_status(FakeConnection(cursor), 81, False, "t3590", 1726)

    assert cursor.procedure == "INTERFACE_AUDITORIA_GLOSAS_PCK.ALTERAR_SITUACAO_OCORRENCIA"
    assert cursor.parameters == [81, "N", "t3590", 1726]
    assert cursor.closed is True
