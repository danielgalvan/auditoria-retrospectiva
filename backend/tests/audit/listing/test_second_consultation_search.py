from datetime import datetime

from app.services.audit.listing import second_consultation_search as service


class FakeCursor:
    def __init__(self, rows):
        self.rows = rows
        self.query = None
        self.parameters = None
        self.closed = False

    def execute(self, query, parameters):
        self.query = query
        self.parameters = parameters

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.fake_cursor = cursor

    def cursor(self):
        return self.fake_cursor


def test_enrich_attendance_intervals_uses_calendar_days_and_previous_attendance():
    cursor = FakeCursor(
        [
            (10, datetime(2026, 11, 17, 8), datetime(2026, 11, 2, 23)),
            (11, datetime(2026, 11, 17, 8), None),
        ]
    )
    audits = [
        {"nrSeqAnalise": 10},
        {"nrSeqAnalise": 11},
        {"nrSeqAnalise": 12},
        {"nrSeqAnalise": None},
    ]

    result = service.enrich_attendance_intervals(FakeConnection(cursor), 77, audits)

    assert [audit["attendanceIntervalDays"] for audit in result] == [15, None, None, None]
    assert cursor.parameters == {"transaction_id": 77}
    assert "pls_conta" in cursor.query
    assert cursor.closed is True


def test_enrich_attendance_intervals_skips_oracle_when_there_are_no_analysis_ids():
    result = service.enrich_attendance_intervals(None, 77, [{"nrSeqAnalise": None}])

    assert result == [{"nrSeqAnalise": None, "attendanceIntervalDays": None}]


def test_interval_filter_includes_minimum_and_maximum_and_excludes_missing_history():
    audits = [
        {"nrSeqAnalise": 1, "attendanceIntervalDays": 13},
        {"nrSeqAnalise": 2, "attendanceIntervalDays": 14},
        {"nrSeqAnalise": 3, "attendanceIntervalDays": 15},
        {"nrSeqAnalise": 4, "attendanceIntervalDays": 16},
        {"nrSeqAnalise": 5, "attendanceIntervalDays": None},
    ]

    result = service.filter_attendance_intervals(audits, 14, 15)

    assert [audit["nrSeqAnalise"] for audit in result] == [2, 3]


def test_second_consultation_search_filters_and_paginates_in_the_backend(monkeypatch):
    received = {}
    candidates = [
        {"nrSeqAnalise": 1, "attendanceIntervalDays": 15},
        {"nrSeqAnalise": 2, "attendanceIntervalDays": 9},
        {"nrSeqAnalise": 3, "attendanceIntervalDays": 10},
    ]

    def execute(_connection, filters, *_args):
        received.update(filters)
        return 531, candidates, "", len(candidates)

    monkeypatch.setattr(service, "execute_audit_search", execute)
    monkeypatch.setattr(
        service,
        "enrich_attendance_intervals",
        lambda _connection, _transaction, audits: audits,
    )
    filters = {
        "attendance_interval_days_from": 10,
        "attendance_interval_days_to": 15,
        "page_number": 2,
        "page_size": 1,
        "sort_criteria": [{"column_id": "auditNumber", "direction": "asc"}],
    }

    transaction_id, page, filtered, total, database_ms = service.execute_second_consultation_search(
        object(), filters, "t3590", 1, 62, None
    )

    assert transaction_id == 531
    assert [audit["nrSeqAnalise"] for audit in filtered] == [1, 3]
    assert [audit["nrSeqAnalise"] for audit in page] == [3]
    assert total == 2
    assert database_ms >= 0
    assert received["attendance_interval_days_from"] is None
    assert received["attendance_interval_days_to"] is None
    assert received["page_size"] is None
    assert received["page_only"] is False
    assert received["sort_criteria"] == []


def test_second_consultation_search_returns_an_empty_page_past_the_end(monkeypatch):
    monkeypatch.setattr(
        service,
        "execute_audit_search",
        lambda *_args: (532, [{"nrSeqAnalise": 1, "attendanceIntervalDays": 5}], "", 1),
    )
    monkeypatch.setattr(
        service,
        "enrich_attendance_intervals",
        lambda _connection, _transaction, audits: audits,
    )

    _, page, _, total, _ = service.execute_second_consultation_search(
        object(),
        {"page_number": 2, "page_size": 10},
        "t3590",
        1,
        None,
        None,
    )

    assert page == []
    assert total == 1
