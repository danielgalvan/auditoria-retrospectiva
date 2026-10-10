from datetime import datetime

from app.services.audit.context.audit_technical_data import (
    get_audit_technical_data,
)


class FakeCursor:
    description = [
        ("NR_SEQUENCIA",),
        ("DS_STATUS",),
        ("DT_ANALISE",),
        ("DT_PRAZO_ANALISE",),
        ("VL_APRESENTADO",),
        ("VL_CALCULADO",),
        ("VL_GLOSA",),
        ("VL_LIBERADO",),
        ("NM_USUARIO",),
        ("AUDITOR",),
    ]

    def __init__(self, row):
        self.row = row
        self.closed = False

    def var(self, _):
        return self

    def setvalue(self, _, value):
        self.value = value

    def getvalue(self):
        return self

    def callproc(self, name, params):
        self.procedure = (name, params)

    def fetchall(self):
        return [self.row]

    def fetchone(self):
        return self.row

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.cursor_instance = cursor

    def cursor(self):
        return self.cursor_instance


def test_get_audit_technical_data_returns_current_transaction_values():
    cursor = FakeCursor(
        (
            8338,
            "Em auditoria",
            datetime(2026, 8, 20),
            datetime(2026, 8, 25),
            14879,
            14725.73,
            0,
            13043.57,
            "rhay",
            "Marinalva Soares",
        )
    )

    result = get_audit_technical_data(FakeConnection(cursor), 8338, 2922)

    assert result == {
        "auditNumber": 8338,
        "status": "Em auditoria",
        "periodStart": "20/08/2026",
        "periodEnd": "25/08/2026",
        "amountPresented": "R$ 14.879,00",
        "amountCalculated": "R$ 14.725,73",
        "amountDiscounted": "R$ 0,00",
        "amountReleased": "R$ 13.043,57",
        "auditor": "Marinalva Soares",
    }
    assert (
        cursor.procedure[0]
        == "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_CONTEXTO_TECNICO"
    )
    assert cursor.procedure[1][:2] == [8338, 2922]
    assert cursor.closed is True


def test_get_audit_technical_data_uses_login_when_auditor_description_is_empty():
    cursor = FakeCursor(
        (
            8355,
            "Em auditoria",
            datetime(2026, 8, 20),
            datetime(2026, 8, 25),
            14879,
            14725.73,
            0,
            13043.57,
            "rhay",
            None,
        )
    )

    result = get_audit_technical_data(FakeConnection(cursor), 8355, 2922)

    assert result["auditor"] == "rhay"
