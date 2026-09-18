from datetime import date, datetime

from app.services.interchange_report_mapping import INTERCHANGE_REPORT_INT_FIELDS
from app.services.interchange_report_query import get_interchange_report_interface


class ResultCursor:
    def __init__(self, rows):
        self.rows = list(rows)
        self.closed = False

    def fetchone(self):
        return self.rows.pop(0) if self.rows else None

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class Var:
    def __init__(self, value=None):
        self.value = value

    def getvalue(self):
        return self.value


class Cursor:
    def __init__(self, values):
        self.values, self.calls, self.closed = values, [], False

    def var(self, *_args, **_kwargs):
        return Var(self.values.pop(0) if self.values else None)

    def callproc(self, name, params):
        self.calls.append((name, params))

    def close(self):
        self.closed = True


class Connection:
    def __init__(self, cursor_values):
        self.cursor_values = cursor_values
        self.cursors = []

    def cursor(self):
        cursor = Cursor(self.cursor_values.pop(0))
        self.cursors.append(cursor)
        return cursor


HEADER = (
    41,
    "S",
    datetime(2026, 9, 2, 8, 30),
    None,
    "Maria",
    "REQ",
    "158",
    None,
    None,
    "35 anos",
    88,
)


def test_reads_report_exclusively_through_package():
    details = [None] * len(INTERCHANGE_REPORT_INT_FIELDS)
    details[1], details[3] = "N", date(2026, 9, 2)
    connection = Connection(
        [
            [
                ResultCursor([HEADER]),
                ResultCursor([(99, 5, 3070115, "Procedimento", date(2026, 9, 2))]),
                ResultCursor([tuple(details)]),
            ]
        ]
    )

    report = get_interchange_report_interface(connection, 1720, 7260)

    assert report["reportId"] == "41"
    assert report["details"]["IE_PROCED_PRINC_AUT"] == "no"
    assert [call[0] for call in connection.cursors[0].calls] == [
        "INTERFACE_INTERCAMBIO_PCK.OBTER_CABECALHO",
        "INTERFACE_INTERCAMBIO_PCK.OBTER_PROCEDIMENTOS",
        "INTERFACE_INTERCAMBIO_PCK.OBTER_DETALHES",
    ]
    assert connection.cursors[0].closed is True
