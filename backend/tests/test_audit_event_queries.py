from datetime import date, datetime, timedelta, timezone

import pytest

from app.services.audit_event_queries import query_audit_events


class FakeVariable:
    def __init__(self, value=None):
        self.value = value

    def getvalue(self):
        return self.value


class FakeResultCursor:
    def __init__(self, rows):
        self.rows = rows
        self.closed = False

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeCursor:
    def __init__(self, rows, total=0, error=None):
        self.result = FakeResultCursor(rows)
        self.total = total
        self.error = error
        self.variables = []
        self.call = None
        self.closed = False

    def var(self, _kind):
        variable = FakeVariable()
        self.variables.append(variable)
        return variable

    def callproc(self, name, arguments):
        self.call = (name, arguments)
        arguments[-2].value = self.total
        arguments[-1].value = self.result
        if self.error:
            raise self.error

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.fake_cursor = cursor

    def cursor(self):
        return self.fake_cursor


def _query(connection, **overrides):
    values = {
        "date_from": date(2026, 10, 1),
        "date_to": date(2026, 10, 6),
        "username": "  t3590  ",
        "profile_code": 10,
        "establishment": 2,
        "environment": "TEST",
        "category": "ACCESS",
        "action": "  screen_opened  ",
        "outcome": "SUCCEEDED",
        "resource_type": "SCREEN",
        "resource_id": "  9885  ",
        "operation_id": "  9a0ee14a-9b63-43c0-9a46-6d82f0cabf5e  ",
        "offset": 50,
        "limit": 25,
    }
    values.update(overrides)
    return query_audit_events(connection, **values)


def test_query_audit_events_maps_columns_filters_and_clob_values():
    occurred_at = datetime(2026, 10, 5, 12, 30, tzinfo=timezone.utc)
    result_cursor = FakeResultCursor([])
    row = (
        41,
        occurred_at,
        "9a0ee14a-9b63-43c0-9a46-6d82f0cabf5e",
        "ACCESS",
        "screen_opened",
        "SUCCEEDED",
        "t3590",
        10,
        2,
        "TEST",
        "BACKEND",
        "SCREEN",
        "9885",
        "POST",
        "/audits/{id}",
        200,
        13,
        4,
        None,
        None,
        None,
        FakeClob('{"screen_code":"audit_list"}'),
    )
    cursor = FakeCursor([row], total=101)
    connection = FakeConnection(cursor)

    result = _query(connection)

    assert result == {
        "items": [
            {
                "sequence": 41,
                "occurredAt": occurred_at.isoformat(),
                "operationId": "9a0ee14a-9b63-43c0-9a46-6d82f0cabf5e",
                "category": "ACCESS",
                "action": "screen_opened",
                "outcome": "SUCCEEDED",
                "username": "t3590",
                "profileCode": 10,
                "establishment": 2,
                "environment": "TEST",
                "source": "BACKEND",
                "resourceType": "SCREEN",
                "resourceId": "9885",
                "httpMethod": "POST",
                "endpoint": "/audits/{id}",
                "httpStatus": 200,
                "durationMs": 13.0,
                "resultCount": 4,
                "errorCode": None,
                "errorStage": None,
                "errorSummary": None,
                "details": {"screen_code": "audit_list"},
            }
        ],
        "total": 101,
        "offset": 50,
        "limit": 25,
    }
    name, parameters = cursor.call
    assert name == "INTERFACE_LOG_EVENTOS_PCK.CONSULTAR_EVENTOS"
    assert parameters[:14] == [
        datetime(2026, 10, 1, tzinfo=timezone(timedelta(hours=-3), name="America/Sao_Paulo")),
        datetime(2026, 10, 7, tzinfo=timezone(timedelta(hours=-3), name="America/Sao_Paulo")),
        "t3590",
        10,
        2,
        "TEST",
        "ACCESS",
        "screen_opened",
        "SUCCEEDED",
        "SCREEN",
        "9885",
        "9a0ee14a-9b63-43c0-9a46-6d82f0cabf5e",
        50,
        25,
    ]
    assert cursor.result.closed
    assert cursor.closed


class FakeClob:
    def __init__(self, value):
        self.value = value

    def read(self):
        return self.value


@pytest.mark.parametrize(
    ("content", "expected"),
    [
        (None, None),
        ("", ""),
        ('{"ok":true}', {"ok": True}),
        ("texto legado", "texto legado"),
        (42, 42),
    ],
)
def test_query_audit_events_preserves_null_or_non_json_clob_content(content, expected):
    row = (1, None, None, None, None, None, None, None, None, None, None, None,
           None, None, None, None, None, None, None, None, None, FakeClob(content))
    cursor = FakeCursor([row], total=1)

    result = _query(FakeConnection(cursor), username=" ", action=" ", resource_id=" ", operation_id=" ")

    assert result["items"][0]["details"] == expected
    assert result["items"][0]["occurredAt"] is None
    assert result["total"] == 1
    assert cursor.result.closed and cursor.closed


def test_query_audit_events_stringifies_legacy_date_and_reads_plain_clob_text():
    row = (
        2,
        "2026-10-05 08:30:00",
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        "texto legado",
    )
    cursor = FakeCursor([row], total=1)

    result = _query(FakeConnection(cursor))

    assert result["items"][0]["occurredAt"] == "2026-10-05 08:30:00"
    assert result["items"][0]["details"] == "texto legado"
    assert cursor.result.closed and cursor.closed


def test_query_audit_events_accepts_a_null_clob():
    row = (
        3,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
    )
    cursor = FakeCursor([row], total=1)

    result = _query(FakeConnection(cursor))

    assert result["items"][0]["details"] is None
    assert cursor.result.closed and cursor.closed


def test_query_audit_events_returns_empty_page_and_closes_cursors_on_query_failure():
    cursor = FakeCursor([], total=None)
    result = _query(FakeConnection(cursor), username=None, action=None, resource_id=None, operation_id=None)
    assert result == {"items": [], "total": 0, "offset": 50, "limit": 25}

    failed_cursor = FakeCursor([], error=RuntimeError("Oracle indisponível"))
    with pytest.raises(RuntimeError, match="Oracle indisponível"):
        _query(FakeConnection(failed_cursor))
    assert failed_cursor.closed
