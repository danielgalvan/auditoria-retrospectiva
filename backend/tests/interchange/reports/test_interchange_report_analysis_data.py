from datetime import datetime

from app.services.interchange.reports.interchange_report_analysis_data import (
    get_interchange_report_analysis_data,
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
    def __init__(self, analysis_rows, procedure_rows=None):
        self.analysis_source = FakeResultCursor(analysis_rows)
        self.procedure_source = FakeResultCursor(procedure_rows or [])
        self.calls = []
        self.closed = False

    def var(self, _type):
        return FakeVariable()

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))
        source = (
            self.analysis_source
            if name.endswith("OBTER_INTERCAMBIO_ANALISE")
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


def analysis_row(status="A", account_count=2):
    return (
        account_count,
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


def test_analysis_data_returns_none_and_closes_cursors_when_analysis_is_missing():
    cursor = FakeCursor([])

    result = get_interchange_report_analysis_data(FakeConnection(cursor), 1726, 55)

    assert result is None
    assert [call[0] for call in cursor.calls] == [
        "INTERFACE_INTERCAMBIO_PCK.OBTER_INTERCAMBIO_ANALISE"
    ]
    assert cursor.analysis_source.closed is True
    assert cursor.closed is True


def test_analysis_without_transaction_returns_mapped_data_and_closes_cursor():
    cursor = FakeCursor([analysis_row(status="P")])

    result = get_interchange_report_analysis_data(FakeConnection(cursor), 1726, None)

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
    assert cursor.calls[0][1][0] == 1726
    assert cursor.analysis_source.closed is True
    assert cursor.closed is True


def test_analysis_data_includes_procedures_for_the_whole_analysis_and_closes_cursors():
    cursor = FakeCursor(
        [analysis_row()],
        [("PROC-1", "  Consulta  ", datetime(2026, 9, 4, 11, 0), "I", "  Interno  ")],
    )

    result = get_interchange_report_analysis_data(FakeConnection(cursor), 1726, 55)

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
        "INTERFACE_INTERCAMBIO_PCK.OBTER_INTERCAMBIO_ANALISE",
        "INTERFACE_INTERCAMBIO_PCK.OBTER_INTERCAMBIO_PROCEDIMENTOS",
    ]
    assert cursor.calls[0][1][0] == 1726
    assert cursor.calls[1][1][:2] == [1726, 55]
    assert cursor.analysis_source.closed is True
    assert cursor.procedure_source.closed is True
    assert cursor.closed is True
