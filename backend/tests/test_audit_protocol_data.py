from datetime import datetime

from app.services.audit_protocol_data import get_audit_protocol


class FakeCursor:
    def __init__(self, row):
        self.row = row
        self.closed = False

    def var(self, _):
        return self

    def getvalue(self):
        return self

    def callproc(self, name, parameters):
        self.procedure = (name, parameters)

    def execute(self, sql, **parameters):
        self.sql = sql
        self.parameters = parameters

    def fetchone(self):
        return self.row

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.cursor_instance = cursor

    def cursor(self):
        return self.cursor_instance


def test_protocol_detail_maps_tasy_status_and_readonly_fields():
    cursor = FakeCursor(
        (
            1527,
            datetime(2026, 9, 4),
            datetime(2026, 9, 4),
            None,
            datetime(2026, 9, 1),
            "Lilian Regina Lang",
            "Médico Cooperado",
            "Guia de consulta",
            "Unimed teste",
            "A",
            2,
            0,
            "N",
            "Observação",
            "S",
            "Apresentação automática",
            "2",
            "",
            "",
            "PR",
            "01 - Médico Cooperado",
            "4.03.00",
            1075,
            270,
            270,
            0,
            0,
            270,
            0,
        )
    )

    result = get_audit_protocol(FakeConnection(cursor), 1527)

    assert result["presentationType"] == "Apresentação"
    assert result["maximumQuantity"] == "2"
    assert result["providerTotalValue"] == "R$ 0,00"
    assert result["analysisBatch"] == "1075"
    assert result["tissVersion"] == "4.03.00"
    assert result["status"] == "Em análise"
    assert result["releasedValue"] == "R$ 270,00"
    assert (
        cursor.procedure[0]
        == "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_DETALHE_PROTOCOLO"
    )
    assert cursor.closed is True
