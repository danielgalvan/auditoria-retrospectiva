from datetime import datetime

from app.services.interchange_report_data import (
    INTERCHANGE_REPORT_DATA_SQL,
    get_interchange_report_data,
)


class FakeCursor:
    def __init__(self):
        self.closed = False

    def execute(self, sql, parameters):
        self.sql = sql
        self.parameters = parameters

    def fetchall(self):
        return [
            (
                "10101012",
                "Procedimento de teste",
                datetime(2026, 9, 1),
                0,
                15,
                datetime(2026, 9, 2),
                "t3590",
                None,
                None,
                8355,
                "T",
                "America/Sao_Paulo",
            ),
        ]

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self):
        self.cursor_instance = FakeCursor()

    def cursor(self):
        return self.cursor_instance


def test_get_interchange_report_data_returns_the_procedures_for_the_audit():
    connection = FakeConnection()

    result = get_interchange_report_data(connection, 8355)

    assert result == [{
        "procedureCode": "10101012",
        "procedureDescription": "Procedimento de teste",
        "procedureDate": "01/09/2026",
        "maximumSequence": "0",
        "sequence": "15",
        "updatedAt": "02/09/2026",
        "username": "t3590",
        "nrecUpdatedAt": "N/A",
        "nrecUsername": "N/A",
        "auditNumber": "8355",
        "procedureOrigin": "T",
        "timezone": "America/Sao_Paulo",
    }]
    assert connection.cursor_instance.sql == INTERCHANGE_REPORT_DATA_SQL
    assert connection.cursor_instance.parameters == {"nr_seq_analise": 8355}
    assert connection.cursor_instance.closed is True
