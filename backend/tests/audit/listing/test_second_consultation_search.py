import json
from datetime import date, datetime

from app.services.audit.listing import second_consultation_attendance_history as history
from app.services.audit.listing import second_consultation_search as service


class FakeVariable:
    def setvalue(self, _position, value):
        self.value = value

    def getvalue(self):
        return self.value


class FakeResultCursor:
    def __init__(self, rows):
        self.rows = list(rows)
        self.closed = False

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeCursor:
    def __init__(
        self,
        *,
        history_rows=(),
        current_guide_rows=(),
        candidate_rows=(),
        classification_rows=(),
        extra_rows=None,
    ):
        self.history_rows = list(history_rows)
        self.current_guide_rows = list(current_guide_rows)
        self.candidate_rows = list(candidate_rows)
        self.classification_rows = list(classification_rows)
        self.extra_rows = extra_rows or {}
        self.calls = []
        self.closed = False

    def var(self, _type, **_kwargs):
        return FakeVariable()

    def callproc(self, procedure, parameters):
        self.calls.append((procedure, parameters))
        if procedure.endswith(".OBTER_DETALHES_EM_LOTE"):
            suffixes = (
                ".OBTER_DETALHES_CONTAS",
                ".OBTER_ITENS_CONTAS",
                ".OBTER_AUTORIZACOES_CONTAS",
                ".OBTER_OCORRENCIAS_CONTAS",
                ".OBTER_GUIAS_ATUAIS",
            )
            for output, suffix in zip(parameters[-5:], suffixes):
                rows = self.extra_rows.get(
                    f"INTERFACE_AUD_SEG_CONS_HIST_PCK{suffix}", []
                )
                if suffix == ".OBTER_GUIAS_ATUAIS":
                    rows = self.current_guide_rows
                output.setvalue(0, FakeResultCursor(rows))
            return
        output = parameters[-1]
        rows = self.extra_rows.get(procedure, [])
        if procedure.endswith(".OBTER_HISTORICO"):
            rows = self.history_rows
        elif procedure.endswith(".OBTER_GUIAS_ATUAIS"):
            rows = self.current_guide_rows
        elif procedure.endswith(".OBTER_ANALISES_CANDIDATAS"):
            rows = self.candidate_rows
        elif procedure.endswith(".CLASSIFICAR_GUIAS"):
            rows = self.classification_rows
        output.setvalue(0, FakeResultCursor(rows))

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.fake_cursor = cursor

    def cursor(self):
        return self.fake_cursor


def test_history_uses_oracle_package_and_returns_all_previous_attendances(monkeypatch):
    cursor = FakeCursor(
        history_rows=[
            (
                10,
                200,
                "G-200",
                datetime(2026, 11, 17, 8),
                101,
                "G-101",
                923,
                datetime(2026, 11, 12, 23),
                4,
                924,
                2000,
                3000,
                5,
            ),
            (
                10,
                200,
                "G-200",
                datetime(2026, 11, 17, 8),
                100,
                "G-100",
                922,
                datetime(2026, 11, 2, 23),
                3,
                924,
                2000,
                3000,
                15,
            ),
        ],
        current_guide_rows=[(10, "G-200", "AUT-1", 924, 200)],
    )
    monkeypatch.setattr(history, "get_current_provider_specialties", lambda *_: {})

    result = history.enrich_attendance_intervals(
        FakeConnection(cursor),
        77,
        [{"nrSeqAnalise": 10}],
        date(2026, 11, 1),
        date(2026, 11, 30),
    )

    assert [entry["accountNumber"] for entry in result[0]["previousAttendances"]] == [
        "101",
        "100",
    ]
    assert [entry["intervalDays"] for entry in result[0]["previousAttendances"]] == [
        5,
        15,
    ]
    assert result[0]["attendanceIntervalDays"] == 5
    assert result[0]["currentGuides"] == [
        {"guideSequence": 924, "guideNumber": "G-200", "accountNumbers": ["200"]}
    ]
    assert result[0]["guideAuthorizations"] == [
        {
            "guideNumber": "G-200",
            "authorization": "AUT-1",
            "requestNumber": "924",
            "accountNumber": "200",
        }
    ]
    history_call = cursor.calls[0]
    assert history_call[0] == "INTERFACE_AUD_SEG_CONS_HIST_PCK.OBTER_HISTORICO"
    assert history_call[1][:4] == [
        77,
        date(2026, 11, 1),
        date(2026, 11, 30),
        "[10]",
    ]
    assert cursor.closed


def test_history_includes_same_day_attendances_with_zero_day_interval(monkeypatch):
    cursor = FakeCursor(
        history_rows=[
            (
                5874,
                28782,
                "457",
                datetime(2026, 11, 18, 15, 36, 24),
                28783,
                "455",
                1180,
                datetime(2026, 11, 18, 14, 48, 15),
                5875,
                1181,
                7,
                8,
                0,
            )
        ]
    )
    monkeypatch.setattr(history, "get_current_provider_specialties", lambda *_: {})

    result = history.enrich_attendance_intervals(
        FakeConnection(cursor), 77, [{"nrSeqAnalise": 5874}]
    )

    previous = result[0]["previousAttendances"][0]
    assert previous["attendanceDateTime"] == "18/11/2026 14:48:15"
    assert previous["currentAttendanceDateTime"] == "18/11/2026 15:36:24"
    assert previous["intervalDays"] == 0


def test_history_skips_oracle_when_no_analysis_number_is_available():
    result = history.enrich_attendance_intervals(None, 77, [{"nrSeqAnalise": None}])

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


def test_history_splits_large_analysis_lists_into_bounded_oracle_calls(monkeypatch):
    cursor = FakeCursor()
    monkeypatch.setattr(history, "get_current_provider_specialties", lambda *_: {})
    audits = [{"nrSeqAnalise": number} for number in range(1, 502)]

    result = history.enrich_attendance_intervals(FakeConnection(cursor), 77, audits)

    assert len(result) == 501
    history_calls = [call for call in cursor.calls if call[0].endswith(".OBTER_HISTORICO")]
    assert len(history_calls) == 2
    assert len(json.loads(history_calls[0][1][3])) == 500
    assert json.loads(history_calls[1][1][3]) == [501]


def test_interval_classification_delegates_comparator_and_maps_oracle_totals():
    cursor = FakeCursor(
        classification_rows=[
            ("G", 10, 1, 900, None, "G-1", "S", 12, None, None, None),
            ("G", 10, 2, 901, None, "G-2", "N", None, None, None, None),
            ("R", None, None, None, None, None, None, None, 1, 1, 0),
        ]
    )
    audits = [
        {
            "nrSeqAnalise": 10,
            "currentGuides": [
                {"guideSequence": 900, "guideNumber": "G-1", "accountNumbers": ["1"]},
                {"guideSequence": 901, "guideNumber": "G-2", "accountNumbers": ["2"]},
            ],
            "previousAttendances": [
                {"currentAccountNumber": "1", "intervalDays": 12},
                {"currentAccountNumber": "2", "intervalDays": 3},
            ],
        }
    ]

    result = service.classify_attendance_intervals(
        FakeConnection(cursor), audits, operator=">=", days=10, include_unselected=True
    )

    assert result[0]["selectedGuides"] == [audits[0]["currentGuides"][0]]
    assert result[0]["unselectedGuides"] == [audits[0]["currentGuides"][1]]
    assert result[0]["attendanceIntervalDays"] == 12
    assert service.count_selected_guides(result) == 1
    assert service.count_unselected_guides(result) == 1
    package_call = cursor.calls[0]
    assert package_call[0] == "INTERFACE_AUD_SEG_CONS_BUSCA_PCK.CLASSIFICAR_GUIAS"
    assert package_call[1][1:5] == [">=", 10, None, None]
    payload = json.loads(package_call[1][0])
    assert payload["auditorias"][0]["guias"] == [
        {
            "sequencia": 900,
            "chaveAlternativa": None,
            "numero": "G-1",
            "contas": ["1"],
        },
        {
            "sequencia": 901,
            "chaveAlternativa": None,
            "numero": "G-2",
            "contas": ["2"],
        },
    ]
    assert "intervalos" not in payload["auditorias"][0]


def test_interval_classification_returns_empty_history_as_unselected_from_oracle():
    cursor = FakeCursor(
        classification_rows=[
            ("G", 10, 1, 900, None, "G-1", "N", None, None, None, None),
            ("R", None, None, None, None, None, None, None, 0, 1, 0),
        ]
    )
    audits = [
        {
            "nrSeqAnalise": 10,
            "currentGuides": [
                {"guideSequence": 900, "guideNumber": "G-1", "accountNumbers": ["1"]}
            ],
            "previousAttendances": [],
        }
    ]

    result = service.classify_attendance_intervals(
        FakeConnection(cursor), audits, operator="=", days=15, include_unselected=True
    )

    assert result[0]["selectedGuides"] == []
    assert result[0]["unselectedGuides"] == audits[0]["currentGuides"]
    assert service.count_selected_guides(result) == 0
    assert service.count_unselected_guides(result) == 1


def test_selected_audits_projects_only_oracle_selected_guides_and_related_data():
    selected = {"guideSequence": 10, "guideNumber": "A", "accountNumbers": ["1"]}
    unselected = {"guideSequence": 20, "guideNumber": "B", "accountNumbers": ["2"]}
    audit = {
        "nrSeqAnalise": 5,
        "operatorGuide": "A, B",
        "currentGuides": [selected, unselected],
        "selectedGuides": [selected],
        "unselectedGuides": [unselected],
        "accountCooperators": [
            {"accountNumber": "1", "name": "Selected"},
            {"accountNumber": "2", "name": "Unselected"},
        ],
        "previousAttendances": [
            {"currentAccountNumber": "1"},
            {"currentAccountNumber": "2"},
        ],
        "guideAuthorizations": [
            {"accountNumber": "1", "guideNumber": "A", "authorization": "X", "requestNumber": "R"},
            {"accountNumber": "2", "guideNumber": "B", "authorization": "Y", "requestNumber": "S"},
        ],
        "accountAttendanceDates": {"1": "01/11/2026", "2": "02/11/2026"},
        "_secondConsultationCounts": {"selected": 1, "unselected": 1},
    }

    visible = service.selected_audits([audit])

    assert len(visible) == 1
    assert visible[0]["currentGuides"] == [selected]
    assert visible[0]["accountCooperators"] == [{"accountNumber": "1", "name": "Selected"}]
    assert visible[0]["previousAttendances"] == [{"currentAccountNumber": "1"}]
    assert visible[0]["guideAuthorizations"][0]["authorization"] == "X"
    assert visible[0]["accountAttendanceDates"] == {"1": "01/11/2026"}
    assert "_secondConsultationCounts" not in visible[0]
    assert "unselectedGuides" not in visible[0]


def test_candidate_dates_and_provider_filter_are_sent_to_oracle_package():
    cursor = FakeCursor(
        candidate_rows=[
            (5808, datetime(2026, 11, 11)),
            (5874, datetime(2026, 11, 20)),
            (5890, None),
        ]
    )
    filters = {
        "date_from": "2026-11-10",
        "date_to": "2026-11-18",
        "nr_seq_analise": 5808,
        "provider_code": " 10014 ",
    }

    ids, window, missing = service._attendance_candidates(FakeConnection(cursor), filters, 1)

    assert ids == {5808, 5874, 5890}
    assert window == (date(2026, 11, 11), date(2026, 11, 20))
    assert missing == {5890}
    procedure, parameters = cursor.calls[0]
    assert procedure == "INTERFACE_AUD_SEG_CONS_BUSCA_PCK.OBTER_ANALISES_CANDIDATAS"
    assert parameters[:5] == [
        1,
        5808,
        "10014",
        date(2026, 11, 10),
        date(2026, 11, 18),
    ]


def test_second_consultation_search_sorts_and_paginates_after_oracle_selection(monkeypatch):
    visible = [
        {"nrSeqAnalise": 1, "provider": "Ana"},
        {"nrSeqAnalise": 3, "provider": "Carlos"},
    ]
    monkeypatch.setattr(
        service,
        "_attendance_candidates",
        lambda *_args: ({1, 3}, (date(2026, 11, 1), date(2026, 11, 30)), set()),
    )
    monkeypatch.setattr(
        service,
        "execute_audit_search",
        lambda *_args: (531, [{"nrSeqAnalise": 1}, {"nrSeqAnalise": 3}], [], 2),
    )
    monkeypatch.setattr(service, "enrich_attendance_intervals", lambda _c, _t, audits, *_d: audits)
    monkeypatch.setattr(service, "classify_attendance_intervals", lambda *_args, **_kwargs: visible)
    monkeypatch.setattr(service, "enrich_account_cooperators", lambda *_: None)
    monkeypatch.setattr(service, "selected_audits", lambda audits: audits)

    filters = {
        "page_number": 2,
        "page_size": 1,
        "sort_criteria": [{"column_id": "auditNumber", "direction": "desc"}],
        "date_from": "2026-11-10",
        "date_to": "2026-11-10",
    }

    transaction_id, page, all_audits, count, _ = service.execute_second_consultation_search(
        object(), filters, "t3590", 1, 62, None
    )

    assert transaction_id == 531
    assert page == [{"nrSeqAnalise": 1, "provider": "Ana"}]
    assert all_audits == visible
    assert count == 2


def test_minimum_interval_summary_is_centralized_per_analysis():
    from app.services.audit.listing.second_consultation_rules import (
        minimum_interval_by_analysis,
    )

    assert minimum_interval_by_analysis(
        [(10, 12), (10, 4), (10, None), (11, None), (12, 8)]
    ) == {10: 4, 12: 8}
