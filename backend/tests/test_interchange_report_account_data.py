from datetime import datetime

from app.services.interchange_report_account_data import (
    get_interchange_report_account_data,
)


class FakeVariable:
    def __init__(self):
        self.value = None

    def getvalue(self):
        return self.value


class FakeResultCursor:
    def __init__(self, rows):
        self.rows = list(rows)
        self.closed = False

    def fetchone(self):
        return self.rows.pop(0) if self.rows else None

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeCursor:
    def __init__(self, account_rows, procedure_rows=None):
        self.account_source = FakeResultCursor(account_rows)
        self.procedure_source = FakeResultCursor(procedure_rows or [])
        self.calls = []
        self.closed = False

    def var(self, _type):
        return FakeVariable()

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))
        source = (
            self.account_source
            if name.endswith("OBTER_INTERCAMBIO_CONTA")
            else self.procedure_source
        )
        parameters[-1].value = source

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self._cursor = cursor

    def cursor(self):
        return self._cursor


def account_row(status="A"):
    return (
        status,
        datetime(2026, 9, 1, 8, 30),
        datetime(2026, 9, 10, 17, 45),
        datetime(2026, 9, 2, 9, 15),
        datetime(2026, 9, 8, 12, 0),
        123456,
        98765,
        "  Pessoa Beneficiária  ",
        "42",
    )


def test_account_data_returns_none_and_closes_cursors_when_account_is_missing():
    cursor = FakeCursor([])

    result = get_interchange_report_account_data(
        FakeConnection(cursor), 1726, 1992, 55
    )

    assert result is None
    assert [call[0] for call in cursor.calls] == [
        "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_INTERCAMBIO_CONTA"
    ]
    assert cursor.account_source.closed is True
    assert cursor.closed is True


def test_account_without_transaction_returns_mapped_data_and_closes_cursor():
    cursor = FakeCursor([account_row(status="P")])

    result = get_interchange_report_account_data(
        FakeConnection(cursor), 1726, 1992, None
    )

    assert result == {
        "partialAccount": False,
        "periodStart": "2026-09-01T08:30",
        "periodEnd": "2026-09-10T17:45",
        "patientName": "Pessoa Beneficiária",
        "requirementNumber": "123456",
        "beneficiaryCode": "98765",
        "patientAge": "42",
        "admissionAt": "2026-09-02T09:15",
        "dischargeAt": "2026-09-08T12:00",
        "procedures": [],
    }
    assert len(cursor.calls) == 1
    assert cursor.calls[0][1][:2] == [1726, 1992]
    assert cursor.account_source.closed is True
    assert cursor.closed is True


def test_account_data_includes_procedures_for_selected_transaction_and_closes_cursors():
    cursor = FakeCursor(
        [account_row()],
        [("PROC-1", "  Consulta  ", datetime(2026, 9, 4, 11, 0), "I", "  Interno  ")],
    )

    result = get_interchange_report_account_data(
        FakeConnection(cursor), 1726, 1992, 55
    )

    assert result["partialAccount"] is True
    assert result["procedures"] == [
        {
            "code": "PROC-1",
            "description": "Consulta",
            "performedAt": "2026-09-04",
            "originCode": "I",
            "origin": "Interno",
        }
    ]
    assert [call[0] for call in cursor.calls] == [
        "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_INTERCAMBIO_CONTA",
        "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_INTERCAMBIO_PROCEDIMENTOS",
    ]
    assert cursor.calls[0][1][:2] == [1726, 1992]
    assert cursor.calls[1][1][:3] == [1726, 1992, 55]
    assert cursor.account_source.closed is True
    assert cursor.procedure_source.closed is True
    assert cursor.closed is True
