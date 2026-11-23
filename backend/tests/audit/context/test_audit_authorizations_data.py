from app.services.audit.context.audit_authorizations_data import (
    get_audit_authorizations,
)


class FakeCursor:
    def __init__(self, rows):
        self.rows = list(rows)
        self.closed = False
        self.executions = []

    def execute(self, statement, parameters):
        self.statement = statement
        self.parameters = parameters
        self.executions.append((statement, parameters))

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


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
    statement = cursor.executions[0][0].upper()
    assert cursor.executions[0][1] == {"nr_seq_analise": 9795}
    assert "GUIA.CD_GUIA" in statement
    assert "PLS_GUIA_PLANO GUIA" in statement
    assert "PLS_EXECUCAO_REQUISICAO REQUISICAO" in statement
    assert "REQUISICAO.NR_SEQ_GUIA = GUIA.NR_SEQUENCIA" in statement
    assert "GUIA.NR_SEQUENCIA = CONTA.NR_SEQ_GUIA" in statement
    assert "MAX(ITEM.NR_SEQ_REQUISICAO)" not in statement
    assert cursor.closed is True


def test_get_audit_authorizations_does_not_expose_internal_guide_sequence():
    cursor = FakeCursor([("S", None, 88, None, None, None, "Lote 17", None)])

    result = get_audit_authorizations(FakeConnection(cursor), 9795)

    assert result[0]["guideNumber"] == ""
    assert "guideSequence" not in result[0]
