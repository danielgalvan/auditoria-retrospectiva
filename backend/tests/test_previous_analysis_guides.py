from datetime import datetime

from app.services.previous_analysis_guides import (
    PREVIOUS_ANALYSIS_GUIDES_SQL,
    get_previous_analysis_guides,
)


class FakeCursor:
    def __init__(self, rows):
        self.rows = rows
        self.closed = False

    def execute(self, sql, parameters):
        self.sql = sql
        self.parameters = parameters

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.cursor_instance = cursor

    def cursor(self):
        return self.cursor_instance


def test_get_previous_analysis_guides_maps_totals_by_account():
    cursor = FakeCursor([
        (
            7260,
            "Hospital Vita Batel S A",
            datetime(2026, 7, 26),
            "Guia de SP/SADT",
            "114",
            "Em auditoria",
            173.29,
            0,
            173.29,
            1,
        ),
    ])

    result = get_previous_analysis_guides(FakeConnection(cursor), 1720, 105)

    assert result == [{
        "accountNumber": "7260",
        "number": "114",
        "provider": "Hospital Vita Batel S A",
        "issuedDate": "26/07/2026",
        "type": "Guia de SP/SADT",
        "originalValue": 173.29,
        "currentValue": 0,
        "discountValue": 173.29,
        "itemQuantity": 1,
        "status": "Em auditoria",
    }]
    assert cursor.sql == PREVIOUS_ANALYSIS_GUIDES_SQL
    assert cursor.parameters == {"nr_seq_analise": 1720, "nr_seq_segurado": 105}
    assert "pls_conta_proc" in cursor.sql
    assert "pls_conta_mat" in cursor.sql
    assert cursor.closed is True
