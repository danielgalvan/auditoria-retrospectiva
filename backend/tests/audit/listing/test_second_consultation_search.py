from datetime import datetime

import pytest

from app.services.audit.listing import second_consultation_search as service


class FakeCursor:
    def __init__(self, rows, guide_rows=None):
        self.rows = rows
        self.guide_rows = guide_rows or []
        self.queries = []
        self.query = None
        self.parameters = None
        self.closed = False

    def execute(self, query, parameters):
        self.query = query
        self.parameters = parameters
        self.queries.append(query)

    def fetchall(self):
        return self.rows if len(self.queries) == 1 else self.guide_rows

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.fake_cursor = cursor

    def cursor(self):
        return self.fake_cursor


def test_enrich_attendance_intervals_uses_same_provider_and_beneficiary_and_returns_all_history():
    cursor = FakeCursor(
        [
            (10, 200, "G-200", datetime(2026, 11, 17, 8), 101, "G-101", datetime(2026, 11, 12, 23), 5),
            (10, 200, "G-200", datetime(2026, 11, 17, 8), 100, "G-100", datetime(2026, 11, 2, 23), 4),
            (11, 300, "G-300", datetime(2026, 11, 17, 8), None, None, None, None),
        ],
        guide_rows=[
            (10, "G-200", "AUT-1", 923),
            (10, "G-200", "AUT-2", 924),
            (10, "G-201", None, None),
            (10, "G-202", None, 925),
            (11, "G-300", "AUT-3", 42),
        ],
    )
    audits = [
        {
            "nrSeqAnalise": 10,
            "providerCode": "P-1",
            "beneficiary": "Beneficiário atual",
            "attendanceDate": "17/11/2026",
        },
        {"nrSeqAnalise": 11},
        {"nrSeqAnalise": 12},
        {"nrSeqAnalise": None},
    ]

    result = service.enrich_attendance_intervals(FakeConnection(cursor), 77, audits)

    assert [audit["attendanceIntervalDays"] for audit in result] == [5, None, None, None]
    assert result[0]["previousAttendances"] == [
        {
            "guideNumber": "G-101",
            "attendanceDate": "12/11/2026",
            "attendanceDateTime": "12/11/2026 23:00:00",
            "intervalDays": 5,
            "analysisNumber": 5,
            "accountNumber": "101",
            "currentAccountNumber": "200",
            "currentGuideNumber": "G-200",
            "currentAttendanceDate": "17/11/2026",
            "currentAttendanceDateTime": "17/11/2026 08:00:00",
        },
        {
            "guideNumber": "G-100",
            "attendanceDate": "02/11/2026",
            "attendanceDateTime": "02/11/2026 23:00:00",
            "intervalDays": 15,
            "analysisNumber": 4,
            "accountNumber": "100",
            "currentAccountNumber": "200",
            "currentGuideNumber": "G-200",
            "currentAttendanceDate": "17/11/2026",
            "currentAttendanceDateTime": "17/11/2026 08:00:00",
        },
    ]
    assert result[0]["providerCode"] == "P-1"
    assert result[0]["beneficiary"] == "Beneficiário atual"
    assert result[0]["attendanceDate"] == "17/11/2026"
    assert result[1]["previousAttendances"] == []
    assert result[2]["previousAttendances"] == []
    assert result[0]["guideAuthorizations"] == [
        {"guideNumber": "G-200", "authorization": "AUT-1", "requestNumber": "923"},
        {"guideNumber": "G-200", "authorization": "AUT-2", "requestNumber": "924"},
        {"guideNumber": "G-201", "authorization": "", "requestNumber": ""},
        {"guideNumber": "G-202", "authorization": "", "requestNumber": "925"},
    ]
    assert result[1]["guideAuthorizations"] == [
        {"guideNumber": "G-300", "authorization": "AUT-3", "requestNumber": "42"}
    ]
    assert result[2]["guideAuthorizations"] == []
    assert cursor.parameters == {"transaction_id": 77}
    history_query, guides_query = cursor.queries
    assert "pls_conta" in history_query
    assert "anterior.nr_seq_prestador = conta_atual.nr_seq_prestador" in history_query
    assert "anterior.nr_seq_segurado = conta_atual.nr_seq_segurado" in history_query
    assert "anterior.dt_atendimento < conta_atual.dt_atendimento" in history_query
    assert "conta_atual.nr_seq_analise = atual.nr_sequencia" in history_query
    assert "nr_seq_prestador_exec" not in history_query
    assert "dt_atendimento_referencia" not in history_query
    assert "anterior.nr_seq_analise <> atual.nr_sequencia" in history_query
    assert "anterior.cd_guia" in history_query
    assert "MAX(" not in history_query
    assert "ORDER BY atual.nr_sequencia" in history_query
    assert "conta.cd_guia, requisicao.cd_senha" in guides_query
    assert "conta.cd_senha" not in guides_query
    assert "execucao.nr_seq_guia = guia.nr_sequencia" in guides_query
    assert "guia.nr_sequencia = conta.nr_seq_guia" in guides_query
    assert "LEFT JOIN pls_requisicao requisicao" in guides_query
    assert "requisicao.nr_sequencia = execucao.nr_seq_requisicao" in guides_query
    assert cursor.closed is True


def test_enrich_attendance_intervals_skips_oracle_when_there_are_no_analysis_ids():
    result = service.enrich_attendance_intervals(None, 77, [{"nrSeqAnalise": None}])

    assert result == [
        {
            "nrSeqAnalise": None,
            "attendanceIntervalDays": None,
            "previousAttendances": [],
            "guideAuthorizations": [],
        }
    ]


def test_enrich_attendance_intervals_shows_a_same_day_attendance_with_zero_days():
    cursor = FakeCursor(
        [(5874, 28782, "457", datetime(2026, 11, 18, 15, 36, 24), 28783, "455", datetime(2026, 11, 18, 14, 48, 15), 5875)],
        guide_rows=[(5874, "457", "1181", 1181)],
    )

    result = service.enrich_attendance_intervals(
        FakeConnection(cursor), 77, [{"nrSeqAnalise": 5874}]
    )

    assert result[0]["previousAttendances"] == [
        {
            "guideNumber": "455",
            "attendanceDate": "18/11/2026",
            "attendanceDateTime": "18/11/2026 14:48:15",
            "intervalDays": 0,
            "analysisNumber": 5875,
            "accountNumber": "28783",
            "currentAccountNumber": "28782",
            "currentGuideNumber": "457",
            "currentAttendanceDate": "18/11/2026",
            "currentAttendanceDateTime": "18/11/2026 15:36:24",
        }
    ]
    assert result[0]["attendanceIntervalDays"] == 0
    assert result[0]["guideAuthorizations"] == [
        {"guideNumber": "457", "authorization": "1181", "requestNumber": "1181"}
    ]


def test_ops_case_with_two_previous_attendances_and_interval_filter():
    cursor = FakeCursor(
        [
            (5808, 28642, "426", datetime(2026, 11, 10, 9, 31, 8), 25151, "423", datetime(2026, 11, 9, 17, 30, 3), 5470),
            (5808, 28642, "426", datetime(2026, 11, 10, 9, 31, 8), 25152, "422", datetime(2026, 11, 9, 13, 55, 5), 5471),
        ],
        guide_rows=[(5808, "426", "1127", 1127)],
    )

    result = service.enrich_attendance_intervals(FakeConnection(cursor), 77, [{"nrSeqAnalise": 5808}])

    assert [(item["accountNumber"], item["guideNumber"], item["intervalDays"]) for item in result[0]["previousAttendances"]] == [
        ("25151", "423", 1),
        ("25152", "422", 1),
    ]
    assert result[0]["guideAuthorizations"] == [
        {"guideNumber": "426", "authorization": "1127", "requestNumber": "1127"}
    ]
    assert service.filter_attendance_intervals(result, "=", 1) == result
    assert service.filter_attendance_intervals(result, ">", 1) == []


def test_enrich_attendance_intervals_returns_no_history_when_provider_or_beneficiary_differs():
    cursor = FakeCursor(
        [(10, 200, "G-200", datetime(2026, 11, 17, 8), None, None, None, None)]
    )
    audits = [{"nrSeqAnalise": 10, "providerCode": "P-1", "cardNumber": "S-1"}]

    result = service.enrich_attendance_intervals(FakeConnection(cursor), 77, audits)

    assert result[0]["previousAttendances"] == []
    assert result[0]["attendanceIntervalDays"] is None
    assert "anterior.nr_seq_prestador = conta_atual.nr_seq_prestador" in cursor.queries[0]
    assert "anterior.nr_seq_segurado = conta_atual.nr_seq_segurado" in cursor.queries[0]


def test_history_calculates_each_current_account_independently():
    cursor = FakeCursor(
        [
            (10, 202, "G-2", datetime(2026, 11, 17, 9), 100, "G-0", datetime(2026, 11, 2, 10), 5),
            (10, 201, "G-1", datetime(2026, 11, 3, 12), 100, "G-0", datetime(2026, 11, 2, 10), 5),
            (10, 203, "G-3", None, None, None, None, None),
        ]
    )

    result = service.enrich_attendance_intervals(FakeConnection(cursor), 77, [{"nrSeqAnalise": 10}])

    history = result[0]["previousAttendances"]
    assert [(item["currentAccountNumber"], item["currentAttendanceDate"], item["intervalDays"]) for item in history] == [
        ("202", "17/11/2026", 15),
        ("201", "03/11/2026", 1),
    ]
    assert result[0]["attendanceIntervalDays"] == 1
    assert service.filter_attendance_intervals(result, "=", 15)[0]["attendanceIntervalDays"] == 15
    assert service.filter_attendance_intervals(result, "<", 2)[0]["attendanceIntervalDays"] == 1


@pytest.mark.parametrize(
    ("operator", "days", "expected"),
    [
        ("<", 10, [1]),
        ("<", 5, []),
        ("<=", 5, [1]),
        ("=", 15, [1]),
        (">=", 20, [1]),
        (">=", 30, [1]),
        (">", 15, [1]),
        (">", 30, []),
    ],
)
def test_interval_comparator_matches_any_previous_attendance(operator, days, expected):
    audits = [
        {
            "nrSeqAnalise": 1,
            "attendanceIntervalDays": 5,
            "previousAttendances": [
                {"intervalDays": 5},
                {"intervalDays": 15},
                {"intervalDays": 30},
            ],
        },
        {"nrSeqAnalise": 2, "attendanceIntervalDays": None, "previousAttendances": []},
    ]

    result = service.filter_attendance_intervals(audits, operator, days)

    assert [audit["nrSeqAnalise"] for audit in result] == expected
    if result:
        nearest_matching_interval = next(
            interval
            for interval in (5, 15, 30)
            if service._matches_comparator(interval, operator, days)
        )
        assert result[0]["attendanceIntervalDays"] == nearest_matching_interval


def test_interval_range_matches_any_previous_attendance_and_excludes_missing_history():
    audits = [
        {
            "nrSeqAnalise": 1,
            "attendanceIntervalDays": 5,
            "previousAttendances": [
                {"intervalDays": 5},
                {"intervalDays": 15},
                {"intervalDays": 30},
            ],
        },
        {"nrSeqAnalise": 2, "attendanceIntervalDays": None, "previousAttendances": []},
    ]

    result = service.filter_attendance_intervals(audits, minimum=14, maximum=15)

    assert [audit["nrSeqAnalise"] for audit in result] == [1]
    assert result[0]["attendanceIntervalDays"] == 15


def test_second_consultation_search_filters_and_paginates_in_the_backend(monkeypatch):
    received = {}
    candidates = [
        {
            "nrSeqAnalise": 1,
            "attendanceIntervalDays": 15,
            "previousAttendances": [{"intervalDays": 15}],
        },
        {
            "nrSeqAnalise": 2,
            "attendanceIntervalDays": 9,
            "previousAttendances": [{"intervalDays": 9}],
        },
        {
            "nrSeqAnalise": 3,
            "attendanceIntervalDays": 10,
            "previousAttendances": [{"intervalDays": 10}],
        },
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
        "attendance_interval_operator": ">=",
        "attendance_interval_days": 10,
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
    assert received["attendance_interval_operator"] is None
    assert received["attendance_interval_days"] is None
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
