from datetime import datetime

from app.services.interchange_authorized_procedures_data import (
    INTERCHANGE_AUTHORIZED_PROCEDURES_SQL,
    get_interchange_authorized_procedures_data,
)


class FakeCursor:
    description = [
        ("IE_PROCED_PRINC_AUT",),
        ("DS_PROCED_PRINC_AUT",),
        ("DT_ATUALIZACAO",),
        ("NR_SEQ_ANALISE",),
        ("NR_SEQUENCIA",),
    ]

    def __init__(self):
        self.closed = False

    def execute(self, sql, parameters):
        self.sql = sql
        self.parameters = parameters

    def fetchall(self):
        return [("S", None, datetime(2026, 9, 1, 14, 10), 8355, 7)]

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self):
        self.cursor_instance = FakeCursor()

    def cursor(self):
        return self.cursor_instance


def test_get_interchange_authorized_procedures_data_returns_formatted_rows_and_columns():
    connection = FakeConnection()

    result = get_interchange_authorized_procedures_data(connection, 8355)

    assert result == {
        "columns": [
            {"key": "ie_proced_princ_aut", "label": "Ie Proced Princ Aut"},
            {"key": "ds_proced_princ_aut", "label": "Ds Proced Princ Aut"},
            {"key": "dt_atualizacao", "label": "Dt Atualizacao"},
            {"key": "nr_seq_analise", "label": "Nr Seq Analise"},
            {"key": "nr_sequencia", "label": "Nr Sequencia"},
        ],
        "items": [{
            "ie_proced_princ_aut": "S",
            "ds_proced_princ_aut": "N/A",
            "dt_atualizacao": "01/09/2026 14:10",
            "nr_seq_analise": "8355",
            "nr_sequencia": "7",
        }],
    }
    assert connection.cursor_instance.sql == INTERCHANGE_AUTHORIZED_PROCEDURES_SQL
    assert connection.cursor_instance.parameters == {"nr_seq_analise": 8355}
    assert connection.cursor_instance.closed is True
