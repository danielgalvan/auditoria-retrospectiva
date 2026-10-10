from datetime import date, datetime

from app.services.interchange.reports.interchange_report_mapping import INTERCHANGE_REPORT_INT_FIELDS
from app.services.interchange.reports.interchange_report_query import get_interchange_report_interface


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


class FailingResultCursor(ResultCursor):
    def __init__(self, failure):
        super().__init__([])
        self.failure = failure

    def fetchone(self):
        raise self.failure

    def fetchall(self):
        raise self.failure


class Var:
    def __init__(self, value=None):
        self.value = value

    def getvalue(self):
        return self.value


class Cursor:
    def __init__(self, values, failure_at_call=None):
        self.values, self.calls, self.closed = values, [], False
        self.failure_at_call = failure_at_call

    def var(self, *_args, **_kwargs):
        return Var(self.values.pop(0) if self.values else None)

    def callproc(self, name, params):
        self.calls.append((name, params))
        if len(self.calls) == self.failure_at_call:
            raise RuntimeError("falha ao consultar package")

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


def test_returns_none_and_closes_header_cursor_when_report_does_not_exist():
    header_cursor = ResultCursor([])
    connection = Connection([[header_cursor]])

    report = get_interchange_report_interface(connection, 1720, 7260)

    assert report is None
    assert header_cursor.closed is True
    assert connection.cursors[0].closed is True


def test_report_without_optional_details_skips_details_package():
    header_without_details = HEADER[:-1] + (None,)
    header_cursor = ResultCursor([header_without_details])
    procedures_cursor = ResultCursor([])
    connection = Connection([[header_cursor, procedures_cursor]])

    report = get_interchange_report_interface(connection, 1720, 7260)

    assert report["details"] == {}
    assert report["procedures"] == []
    assert [call[0] for call in connection.cursors[0].calls] == [
        "INTERFACE_INTERCAMBIO_PCK.OBTER_CABECALHO",
        "INTERFACE_INTERCAMBIO_PCK.OBTER_PROCEDIMENTOS",
    ]
    assert header_cursor.closed is True
    assert procedures_cursor.closed is True
    assert connection.cursors[0].closed is True


def test_closes_header_cursor_when_fetching_header_fails():
    source = FailingResultCursor(RuntimeError("falha ao ler cabeçalho"))
    connection = Connection([[source]])

    try:
        get_interchange_report_interface(connection, 1720, 7260)
    except RuntimeError as error:
        assert str(error) == "falha ao ler cabeçalho"
    else:
        raise AssertionError("A falha ao ler o cabeçalho deveria ser propagada")

    assert source.closed is True
    assert connection.cursors[0].closed is True


def test_closes_open_cursors_when_a_later_package_call_fails():
    header_cursor = ResultCursor([HEADER])
    cursor = Cursor([header_cursor, ResultCursor([])], failure_at_call=2)
    connection = Connection([])
    connection.cursor = lambda: cursor

    try:
        get_interchange_report_interface(connection, 1720, 7260)
    except RuntimeError as error:
        assert str(error) == "falha ao consultar package"
    else:
        raise AssertionError("A falha da package deveria ser propagada")

    assert header_cursor.closed is True
    assert cursor.closed is True
