from app.services.audit.occurrences.audit_discount_reasons_data import get_audit_discount_reasons
from app.services.interchange.catalogs.interchange_procedure_origins import (
    get_interchange_procedure_origins,
)
from app.services.interchange.catalogs.interchange_procedures import search_interchange_procedures


class FakeResultCursor:
    def __init__(self, rows):
        self.rows = rows
        self.closed = False

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeVariable:
    def __init__(self):
        self.value = None

    def getvalue(self):
        return self.value


class FakeCursor:
    def __init__(self, rows):
        self.source = FakeResultCursor(rows)
        self.closed = False

    def var(self, _type):
        return FakeVariable()

    def callproc(self, procedure, parameters):
        self.procedure = procedure
        self.parameters = parameters
        parameters[-1].value = self.source

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.cursor_instance = cursor

    def cursor(self):
        return self.cursor_instance


def test_discount_reason_catalog_maps_values_and_forwards_filters():
    cursor = FakeCursor([(7, "  Motivo clinico  ", "  Parecer padrao  ")])

    result = get_audit_discount_reasons(FakeConnection(cursor), 12, "H", "S")

    assert result == [
        {
            "id": "7",
            "description": "Motivo clinico",
            "opinion": "Parecer padrao",
            "requiresOpinion": False,
        }
    ]
    assert cursor.procedure == "INTERFACE_AUDITORIA_GLOSAS_PCK.OBTER_MOTIVOS_GLOSA"
    assert cursor.parameters[:3] == [12, "H", "S"]
    assert cursor.source.closed is True
    assert cursor.closed is True


def test_interchange_procedure_origins_maps_catalog_and_closes_cursors():
    cursor = FakeCursor([("T", "  TUSS  "), ("I", "  Interno  ")])

    result = get_interchange_procedure_origins(FakeConnection(cursor))

    assert result == [{"value": "T", "label": "TUSS"}, {"value": "I", "label": "Interno"}]
    assert cursor.procedure == (
        "INTERFACE_INTERCAMBIO_PCK.OBTER_INTERCAMBIO_ORIGENS"
    )
    assert cursor.source.closed is True
    assert cursor.closed is True


def test_interchange_procedure_search_trims_term_and_maps_results():
    cursor = FakeCursor([("10101012", "  Consulta medica  ")])

    result = search_interchange_procedures(FakeConnection(cursor), "T", "  con  ")

    assert result == [{"code": "10101012", "description": "Consulta medica"}]
    assert cursor.procedure == (
        "INTERFACE_INTERCAMBIO_PCK.PESQUISAR_INTERCAMBIO_PROCEDIMENTOS"
    )
    assert cursor.parameters[:2] == ["T", "con"]
    assert cursor.source.closed is True
    assert cursor.closed is True
