import json
from datetime import date, datetime

import pytest

from app.services.audit.listing import second_consultation_search as service


class FakeCursor:
    def __init__(self, rows, guide_rows=None):
        self.rows = []
        for row in rows:
            if len(row) in {9, 11}:
                # Preserve compact fixtures while shaping them like the history SELECT:
                # previous guide sequence follows its guide number; current provider
                # and beneficiary are the final two columns when provided.
                current_provider_and_beneficiary = row[9:11] if len(row) == 11 else (None, None)
                row = (*row[:6], None, row[6], row[7], row[8], *current_provider_and_beneficiary)
            self.rows.append(row)
        self.guide_rows = guide_rows or []
        self.queries = []
        self.all_parameters = []
        self.query = None
        self.parameters = None
        self.closed = False

    def execute(self, query, parameters):
        self.query = query
        self.parameters = parameters
        self.queries.append(query)
        self.all_parameters.append(parameters)

    def fetchall(self):
        if len(self.queries) == 1:
            return self.rows
        if "SELECT DISTINCT conta.nr_seq_analise, conta.cd_guia" in self.query:
            return self.guide_rows
        return []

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
            (10, 200, "G-200", datetime(2026, 11, 17, 8), 101, "G-101", datetime(2026, 11, 12, 23), 5, 2000),
            (10, 200, "G-200", datetime(2026, 11, 17, 8), 100, "G-100", datetime(2026, 11, 2, 23), 4, 2000),
            (11, 300, "G-300", datetime(2026, 11, 17, 8), None, None, None, None, 3000),
        ],
        guide_rows=[
            (10, "G-200", "AUT-1", 923, 200),
            (10, "G-200", "AUT-2", 924, 200),
            (10, "G-201", None, None, 201),
            (10, "G-202", None, 925, 202),
            (11, "G-300", "AUT-3", 42, 300),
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
            "guideSequence": None,
            "attendanceDate": "12/11/2026",
            "attendanceDateTime": "12/11/2026 23:00:00",
            "intervalDays": 5,
            "analysisNumber": 5,
            "accountNumber": "101",
            "currentAccountNumber": "200",
            "currentGuideNumber": "G-200",
            "currentAttendanceDate": "17/11/2026",
            "currentAttendanceDateTime": "17/11/2026 08:00:00",
            "procedures": [],
            "authorizationRequests": [],
        },
        {
            "guideNumber": "G-100",
            "guideSequence": None,
            "attendanceDate": "02/11/2026",
            "attendanceDateTime": "02/11/2026 23:00:00",
            "intervalDays": 15,
            "analysisNumber": 4,
            "accountNumber": "100",
            "currentAccountNumber": "200",
            "currentGuideNumber": "G-200",
            "currentAttendanceDate": "17/11/2026",
            "currentAttendanceDateTime": "17/11/2026 08:00:00",
            "procedures": [],
            "authorizationRequests": [],
        },
    ]
    assert result[0]["providerCode"] == "P-1"
    assert result[0]["beneficiary"] == "Beneficiário atual"
    assert result[0]["attendanceDate"] == "17/11/2026"
    assert result[1]["previousAttendances"] == []
    assert result[2]["previousAttendances"] == []
    assert result[0]["guideAuthorizations"] == [
        {"guideNumber": "G-200", "authorization": "AUT-1", "requestNumber": "923", "accountNumber": "200"},
        {"guideNumber": "G-200", "authorization": "AUT-2", "requestNumber": "924", "accountNumber": "200"},
        {"guideNumber": "G-201", "authorization": "", "requestNumber": "", "accountNumber": "201"},
        {"guideNumber": "G-202", "authorization": "", "requestNumber": "925", "accountNumber": "202"},
    ]
    assert result[1]["guideAuthorizations"] == [
        {"guideNumber": "G-300", "authorization": "AUT-3", "requestNumber": "42", "accountNumber": "300"}
    ]
    assert result[2]["guideAuthorizations"] == []
    assert cursor.parameters == {"transaction_id": 77, "date_from": None, "date_to": None, "audit_ids": "[10, 11, 12]"}
    history_query = cursor.queries[0]
    guides_query = next(
        query
        for query in cursor.queries
        if "SELECT DISTINCT conta.nr_seq_analise, conta.cd_guia" in query
    )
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
            "currentGuides": [],
            "currentAccountInconsistencies": [],
        }
    ]


def test_history_queries_only_returned_audit_ids_in_bounded_batches():
    cursor = FakeCursor([])
    audits = [{"nrSeqAnalise": number} for number in range(1, 502)]
    result = service.enrich_attendance_intervals(FakeConnection(cursor), 77, audits)
    assert len(result) == 501
    assert len(cursor.queries) == 4
    assert len(json.loads(cursor.all_parameters[0]["audit_ids"])) == 500
    assert json.loads(cursor.all_parameters[2]["audit_ids"]) == [501]
    assert all("JSON_TABLE(:audit_ids" in query for query in cursor.queries)


def test_enrich_attendance_intervals_shows_a_same_day_attendance_with_zero_days():
    cursor = FakeCursor(
        [(5874, 28782, "457", datetime(2026, 11, 18, 15, 36, 24), 28783, "455", datetime(2026, 11, 18, 14, 48, 15), 5875, 457)],
        guide_rows=[(5874, "457", "1181", 1181, 28782)],
    )

    result = service.enrich_attendance_intervals(
        FakeConnection(cursor), 77, [{"nrSeqAnalise": 5874}]
    )

    assert result[0]["previousAttendances"] == [
        {
            "guideNumber": "455",
            "guideSequence": None,
            "attendanceDate": "18/11/2026",
            "attendanceDateTime": "18/11/2026 14:48:15",
            "intervalDays": 0,
            "analysisNumber": 5875,
            "accountNumber": "28783",
            "currentAccountNumber": "28782",
            "currentGuideNumber": "457",
            "currentAttendanceDate": "18/11/2026",
            "currentAttendanceDateTime": "18/11/2026 15:36:24",
            "procedures": [],
            "authorizationRequests": [],
        }
    ]
    assert result[0]["attendanceIntervalDays"] == 0
    assert result[0]["guideAuthorizations"] == [
        {"guideNumber": "457", "authorization": "1181", "requestNumber": "1181", "accountNumber": "28782"}
    ]


def test_ops_case_with_two_previous_attendances_and_interval_filter():
    cursor = FakeCursor(
        [
            (5808, 28642, "426", datetime(2026, 11, 10, 9, 31, 8), 25151, "423", datetime(2026, 11, 9, 17, 30, 3), 5470, 426),
            (5808, 28642, "426", datetime(2026, 11, 10, 9, 31, 8), 25152, "422", datetime(2026, 11, 9, 13, 55, 5), 5471, 426),
        ],
        guide_rows=[(5808, "426", "1127", 1127, 28642)],
    )

    result = service.enrich_attendance_intervals(FakeConnection(cursor), 77, [{"nrSeqAnalise": 5808}])

    assert [(item["accountNumber"], item["guideNumber"], item["intervalDays"]) for item in result[0]["previousAttendances"]] == [
        ("25151", "423", 1),
        ("25152", "422", 1),
    ]
    assert result[0]["guideAuthorizations"] == [
        {"guideNumber": "426", "authorization": "1127", "requestNumber": "1127", "accountNumber": "28642"}
    ]
    filtered = service.filter_attendance_intervals(result, "=", 1)
    assert filtered[0]["selectedGuides"][0]["guideNumber"] == "426"
    assert service.count_selected_guides(filtered) == 1
    assert service.filter_attendance_intervals(result, ">", 1) == []


def test_guide_is_selected_when_only_one_of_multiple_previous_attendances_matches():
    guide = {"guideSequence": 901, "guideNumber": "CURRENT", "accountNumbers": ["current"]}
    history = [
        {"currentAccountNumber": "current", "guideNumber": "OLD-1", "intervalDays": 0},
        {"currentAccountNumber": "current", "guideNumber": "OLD-2", "intervalDays": 10},
        {"currentAccountNumber": "current", "guideNumber": "OLD-3", "intervalDays": 20},
    ]
    audits = [{"nrSeqAnalise": 901, "currentGuides": [guide], "previousAttendances": history}]

    one_match = service.filter_attendance_intervals(
        audits, "=", 10, include_unselected=True
    )

    assert one_match[0]["selectedGuides"] == [guide]
    assert one_match[0]["unselectedGuides"] == []
    assert one_match[0]["attendanceIntervalDays"] == 10
    assert one_match[0]["previousAttendances"] == history
    visible = service.selected_audits(one_match)
    assert [item["nrSeqAnalise"] for item in visible] == [901]
    assert visible[0]["currentGuides"] == [guide]
    assert service.count_selected_guides(one_match) == 1

    no_matches = service.filter_attendance_intervals(
        audits, ">", 20, include_unselected=True
    )

    assert no_matches[0]["selectedGuides"] == []
    assert no_matches[0]["unselectedGuides"] == [guide]
    assert no_matches[0]["attendanceIntervalDays"] is None
    assert service.selected_audits(no_matches) == []
    assert service.count_selected_guides(no_matches) == 0
    assert service.count_unselected_guides(no_matches) == 1


def test_enrich_attendance_intervals_returns_no_history_when_provider_or_beneficiary_differs():
    cursor = FakeCursor(
        [(10, 200, "G-200", datetime(2026, 11, 17, 8), None, None, None, None, 2000)]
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
            (10, 202, "G-2", datetime(2026, 11, 17, 9), 100, "G-0", datetime(2026, 11, 2, 10), 5, 2020),
            (10, 201, "G-1", datetime(2026, 11, 3, 12), 100, "G-0", datetime(2026, 11, 2, 10), 5, 2010),
            (10, 203, "G-3", None, None, None, None, None, 2030),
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
    selected = service.filter_attendance_intervals(result, "<", 2)[0]
    assert [guide["guideNumber"] for guide in selected["selectedGuides"]] == ["G-1"]
    assert [guide["guideNumber"] for guide in selected["unselectedGuides"]] == ["G-2", "G-3"]
    assert len(selected["previousAttendances"]) == 2


@pytest.mark.parametrize(
    ("operator", "days", "selected"),
    [("<", 5, []), ("<=", 5, [501]), ("=", 15, [501]), (">=", 20, [502]), (">", 20, [])],
)
def test_comparator_selects_guides_individually_when_any_account_interval_matches(operator, days, selected):
    guides = [
        {"guideSequence": 501, "guideNumber": "A", "accountNumbers": ["1", "2"]},
        {"guideSequence": 502, "guideNumber": "B", "accountNumbers": ["3"]},
        {"guideSequence": 503, "guideNumber": "C", "accountNumbers": ["4"]},
    ]
    history = [
        {"currentAccountNumber": "1", "intervalDays": 5},
        {"currentAccountNumber": "2", "intervalDays": 15},
        {"currentAccountNumber": "3", "intervalDays": 20},
    ]
    audits = [{"nrSeqAnalise": 1, "currentGuides": guides, "previousAttendances": history}]
    result = service.filter_attendance_intervals(audits, operator, days)
    if not selected:
        assert result == []
    else:
        assert [guide["guideSequence"] for guide in result[0]["selectedGuides"]] == selected
        assert [guide["guideSequence"] for guide in result[0]["unselectedGuides"]] == [g["guideSequence"] for g in guides if g["guideSequence"] not in selected]
        assert result[0]["previousAttendances"] == history


def test_without_comparator_all_guides_are_selected_including_those_without_history():
    guides = [{"guideSequence": None, "guideNumber": "", "accountNumbers": ["1"]}]
    audits = [{"nrSeqAnalise": 1, "currentGuides": guides, "previousAttendances": []}]
    result = service.filter_attendance_intervals(audits)
    assert result[0]["selectedGuides"] == guides
    assert result[0]["unselectedGuides"] == []
    assert result[0]["attendanceIntervalDays"] is None


def test_guide_without_previous_attendance_is_excluded_when_comparator_is_active():
    matching_guide = {"guideSequence": 501, "guideNumber": "HAS-HISTORY", "accountNumbers": ["1"]}
    guide_without_history = {"guideSequence": 502, "guideNumber": "NO-HISTORY", "accountNumbers": ["2"]}
    audits = [{
        "nrSeqAnalise": 1,
        "currentGuides": [matching_guide, guide_without_history],
        "previousAttendances": [{"currentAccountNumber": "1", "intervalDays": 10}],
    }]

    result = service.filter_attendance_intervals(
        audits, "=", 10, include_unselected=True
    )

    assert result[0]["selectedGuides"] == [matching_guide]
    assert result[0]["unselectedGuides"] == [guide_without_history]
    assert [audit["nrSeqAnalise"] for audit in service.selected_audits(result)] == [1]
    assert service.count_selected_guides(result) == 1
    assert service.count_unselected_guides(result) == 1


def test_guides_group_accounts_by_internal_key_and_keep_missing_keys_separate():
    now = datetime(2026, 11, 18)
    previous = datetime(2026, 11, 17)
    cursor = FakeCursor([
        (10, 1, "A", now, 100, "P", previous, 5, 501),
        (10, 2, "A", now, None, None, None, None, 501),
        (10, 3, "B", now, None, None, None, None, None),
        (10, 4, "B", now, None, None, None, None, None),
    ])
    audits = service.enrich_attendance_intervals(FakeConnection(cursor), 77, [{"nrSeqAnalise": 10}])
    result = service.filter_attendance_intervals(audits, "=", 1)[0]
    assert result["selectedGuides"] == [{"guideSequence": 501, "guideNumber": "A", "accountNumbers": ["1", "2"]}]
    assert [guide["accountNumbers"] for guide in result["unselectedGuides"]] == [["3"], ["4"]]


def test_missing_guide_key_groups_same_number_provider_and_beneficiary():
    now, previous = datetime(2026, 11, 18), datetime(2026, 11, 17)
    cursor = FakeCursor([
        (10, 1, "A", now, 100, "P", previous, 5, None, 7, 8),
        (10, 2, "A", now, None, None, None, None, None, 7, 8),
        (10, 3, "A", now, None, None, None, None, None, 9, 8),
    ])
    audits = service.enrich_attendance_intervals(FakeConnection(cursor), 77, [{"nrSeqAnalise": 10}])
    selected = service.filter_attendance_intervals(audits, "=", 1)[0]
    assert [guide["accountNumbers"] for guide in selected["selectedGuides"]] == [["1", "2"]]
    assert [guide["accountNumbers"] for guide in selected["unselectedGuides"]] == [["3"]]
    assert service.count_selected_guides([selected]) == 1
    assert service.count_unselected_guides([selected]) == 1


def test_visible_audit_excludes_unselected_guides_even_with_equal_display_numbers():
    now, previous = datetime(2026, 11, 18), datetime(2026, 11, 17)
    cursor = FakeCursor([
        (10, 1, "A", now, 100, "P", previous, 5, 501, 7, 8),
        (10, 2, "A", now, 101, "Q", datetime(2026, 10, 1), 6, 502, 7, 8),
    ], guide_rows=[(10, "A", "AUT-1", 101, 1), (10, "A", "AUT-2", 102, 2)])
    audits = service.enrich_attendance_intervals(FakeConnection(cursor), 77, [{"nrSeqAnalise": 10, "operatorGuide": "B"}])
    classified = service.filter_attendance_intervals(audits, "=", 1, include_unselected=True)
    classified[0]["accountCooperators"] = [
        {"accountNumber": "1", "cooperatorName": "Selecionado"},
        {"accountNumber": "2", "cooperatorName": "Não selecionado"},
    ]
    visible = service.selected_audits(classified)[0]
    assert visible["operatorGuide"] == "A"
    assert [guide["guideSequence"] for guide in visible["currentGuides"]] == [501]
    assert [entry["currentAccountNumber"] for entry in visible["previousAttendances"]] == ["1"]
    assert [entry["authorization"] for entry in visible["guideAuthorizations"]] == ["AUT-1"]
    assert [entry["cooperatorName"] for entry in visible["accountCooperators"]] == ["Selecionado"]
    assert visible["accountAttendanceDates"] == {"1": "18/11/2026"}
    assert "unselectedGuides" not in visible
    assert len(classified[0]["unselectedGuides"]) == 1


def test_selected_guide_count_deduplicates_across_analyses_but_not_distinct_sequences():
    audits = [
        {"selectedGuides": [
            {"guideSequence": 501, "guideNumber": "A", "accountNumbers": ["1", "2"]},
            {"guideSequence": 502, "guideNumber": "A", "accountNumbers": ["3"]},
        ]},
        {"selectedGuides": [
            {"guideSequence": 501, "guideNumber": "A", "accountNumbers": ["4"]},
            {"guideSequence": None, "guideNumber": "", "accountNumbers": ["5"]},
        ]},
    ]
    assert service.count_selected_guides(audits) == 2
    assert service.count_unidentified_guide_accounts(audits) == 1
    assert service.count_selected_guides([]) == 0


def test_classification_keeps_unselected_guides_out_of_the_list_and_counts_them_once():
    audits = [
        {"nrSeqAnalise": 1, "currentGuides": [
            {"guideSequence": 501, "guideNumber": "A", "accountNumbers": ["1"]},
            {"guideSequence": 502, "guideNumber": "B", "accountNumbers": ["2"]},
        ], "previousAttendances": [
            {"currentAccountNumber": "1", "intervalDays": 1},
            {"currentAccountNumber": "2", "intervalDays": 20},
        ]},
        {"nrSeqAnalise": 2, "currentGuides": [
            {"guideSequence": 501, "guideNumber": "A", "accountNumbers": ["3"]},
            {"guideSequence": 503, "guideNumber": "C", "accountNumbers": ["4"]},
        ], "previousAttendances": [
            {"currentAccountNumber": "3", "intervalDays": 20},
            {"currentAccountNumber": "4", "intervalDays": 20},
        ]},
    ]
    classified = service.filter_attendance_intervals(audits, "=", 1, include_unselected=True)
    assert [audit["nrSeqAnalise"] for audit in service.selected_audits(classified)] == [1]
    assert [guide["guideNumber"] for guide in classified[0]["selectedGuides"]] == ["A"]
    assert [guide["guideNumber"] for guide in classified[0]["unselectedGuides"]] == ["B"]
    assert classified[1]["selectedGuides"] == []
    assert service.count_selected_guides(classified) == 1
    assert service.count_unselected_guides(classified) == 2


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
        {"nrSeqAnalise": 4, "attendanceIntervalDays": 10, "previousAttendances": [{"intervalDays": 10}]},
    ]

    def execute(_connection, filters, *_args):
        received.update(filters)
        return 531, candidates, "", len(candidates)

    monkeypatch.setattr(service, "execute_audit_search", execute)
    monkeypatch.setattr(service, "_attendance_candidates", lambda *_args: ({1, 2, 3}, (date(2026, 10, 1), date(2026, 11, 30)), set()))
    monkeypatch.setattr(
        service,
        "enrich_attendance_intervals",
        lambda _connection, _transaction, audits, *_dates: audits,
    )
    filters = {
        "attendance_interval_operator": ">=",
        "attendance_interval_days": 10,
        "page_number": 2,
        "page_size": 1,
        "sort_criteria": [{"column_id": "auditNumber", "direction": "asc"}],
        "date_from": "2026-11-10",
        "date_to": "2026-11-10",
        "provider_code": " 10014 ",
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
    assert received["provider_code"] == "10014"
    assert (received["date_from"], received["date_to"]) == ("2026-10-01", "2026-11-30")


def test_second_consultation_search_returns_an_empty_page_past_the_end(monkeypatch):
    monkeypatch.setattr(service, "_attendance_candidates", lambda *_args: ({1}, (date(2026, 11, 1), date(2026, 11, 1)), set()))
    monkeypatch.setattr(
        service,
        "execute_audit_search",
        lambda *_args: (532, [{"nrSeqAnalise": 1, "attendanceIntervalDays": 5}], "", 1),
    )
    monkeypatch.setattr(
        service,
        "enrich_attendance_intervals",
        lambda _connection, _transaction, audits, *_dates: audits,
    )

    _, page, _, total, _ = service.execute_second_consultation_search(
        object(),
        {"page_number": 2, "page_size": 10, "date_from": "2026-11-10", "date_to": "2026-11-10"},
        "t3590",
        1,
        None,
        None,
    )

    assert page == []
    assert total == 1


def test_attendance_candidates_uses_inclusive_dates_and_window_of_analysis_dates():
    cursor = FakeCursor([(5808, datetime(2026, 11, 11)), (5874, datetime(2026, 11, 20))])
    filters = {"date_from": "2026-11-10", "date_to": "2026-11-18"}
    ids, window, missing = service._attendance_candidates(FakeConnection(cursor), filters, 1)
    assert ids == {5808, 5874}
    assert window == (date(2026, 11, 11), date(2026, 11, 20))
    assert missing == set()
    assert cursor.parameters == {"establishment": 1, "audit_number": None, "provider_code": None, "date_from": date(2026, 11, 10), "date_to": date(2026, 11, 18)}
    assert "conta.dt_atendimento >= :date_from" in cursor.query
    assert "conta.dt_atendimento < :date_to + 1" in cursor.query
    assert "configuracao.ie_papel = 'S'" in cursor.query


def test_attendance_candidates_filter_analysis_provider_even_with_audit_number():
    cursor = FakeCursor([(5808, datetime(2026, 11, 11))])
    filters = {"date_from": "2026-11-10", "date_to": "2026-11-10", "nr_seq_analise": 5808, "provider_code": " 10014 "}
    ids, _, _ = service._attendance_candidates(FakeConnection(cursor), filters, 1)
    assert ids == {5808}
    assert cursor.parameters["provider_code"] == "10014"
    assert cursor.parameters["audit_number"] == 5808
    assert "analise.nr_seq_prestador =" in cursor.query
    assert "COUNT(DISTINCT prestador.nr_sequencia) = 1" in cursor.query
    assert "relacao.cd_estabelecimento = :establishment" in cursor.query
    assert "nr_seq_prestador_exec" not in cursor.query
    assert "cooperado" not in cursor.query.lower()


def test_attendance_candidates_tracks_null_analysis_dates_for_native_lookup():
    cursor = FakeCursor([(5808, None)])
    ids, window, missing = service._attendance_candidates(FakeConnection(cursor), {"date_from": "2026-11-10", "date_to": "2026-11-10"}, 1)
    assert ids == missing == {5808}
    assert window is None


def test_second_consultation_loads_null_analysis_dates_and_reopens_same_transaction(monkeypatch):
    calls = []
    class AppendCursor:
        def callproc(self, name, parameters):
            calls.append((name, parameters))
        def close(self):
            pass
    monkeypatch.setattr(service, "_attendance_candidates", lambda *_args: ({1, 2}, (date(2026, 11, 10), date(2026, 11, 10)), {2}))
    searches = []
    def search(_connection, filters, _username, _establishment, _profile, previous):
        searches.append((filters["page_only"], previous))
        rows = [{"nrSeqAnalise": 1}] if len(searches) == 1 else [{"nrSeqAnalise": 1}, {"nrSeqAnalise": 2}]
        return 77, rows, "", len(rows)
    monkeypatch.setattr(service, "execute_audit_search", search)
    monkeypatch.setattr(service, "enrich_attendance_intervals", lambda _c, _t, audits, *_d: audits)
    tx, page, _, total, _ = service.execute_second_consultation_search(
        FakeConnection(AppendCursor()), {"date_from": "2026-11-10", "date_to": "2026-11-10"}, "dgalvan", 1, 1848, None
    )
    assert tx == 77 and [item["nrSeqAnalise"] for item in page] == [1, 2] and total == 2
    assert searches == [(False, None), (True, 77)]
    assert calls == [("INTERFACE_AUDITORIA_BUSCA_LISTAGEM_PCK.ANEXAR_SEGUNDA_CONSULTA", [2, "dgalvan", 1, 77])]


def test_enrichment_limits_current_accounts_and_guide_authorizations_to_the_attendance_period():
    cursor = FakeCursor([])
    start, end = date(2026, 11, 10), date(2026, 11, 18)
    service.enrich_attendance_intervals(FakeConnection(cursor), 77, [{"nrSeqAnalise": 1}], start, end)
    history_query, guides_query = cursor.queries
    assert "conta_atual.dt_atendimento >= :date_from" in history_query
    assert "conta_atual.dt_atendimento < :date_to + 1" in history_query
    assert "conta.dt_atendimento >= :date_from" in guides_query
    assert "conta.dt_atendimento < :date_to + 1" in guides_query
    assert cursor.parameters == {"transaction_id": 77, "date_from": start, "date_to": end, "audit_ids": "[1]"}
