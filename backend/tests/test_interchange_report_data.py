from datetime import datetime

from app.services.interchange_report_data import (
    DELETE_INTERCHANGE_REPORT_DATA_SQL,
    INSERT_INTERCHANGE_REPORT_DATA_SQL,
    INTERCHANGE_REPORT_DETAIL_SQL,
    INTERCHANGE_REPORT_DATA_SQL,
    UPDATE_INTERCHANGE_REPORT_DATA_SQL,
    create_interchange_report_data,
    delete_interchange_report_data,
    get_interchange_report_detail,
    get_interchange_report_data,
    update_interchange_report_data,
)


class FakeCursor:
    def __init__(self):
        self.closed = False
        self.rowcount = 1

    def execute(self, sql, parameters=None):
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

    def fetchone(self):
        return self.fetchall()[0]

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self):
        self.cursor_instance = FakeCursor()

    def cursor(self):
        return self.cursor_instance

    def commit(self):
        self.committed = True


class CreateCursor(FakeCursor):
    def fetchone(self):
        return (42,)


class CreateConnection(FakeConnection):
    def __init__(self):
        self.cursor_instance = CreateCursor()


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


def test_delete_interchange_report_data_uses_the_sequence_and_audit_as_scope():
    connection = FakeConnection()

    result = delete_interchange_report_data(connection, 8355, 15)

    assert result is True
    assert connection.cursor_instance.sql == DELETE_INTERCHANGE_REPORT_DATA_SQL
    assert connection.cursor_instance.parameters == {"nr_seq_analise": 8355, "nr_sequencia": 15}
    assert connection.committed is True
    assert connection.cursor_instance.closed is True


def test_get_interchange_report_detail_uses_sequence_and_audit_as_scope():
    connection = FakeConnection()

    result = get_interchange_report_detail(connection, 8355, 15)

    assert result["sequence"] == "15"
    assert connection.cursor_instance.sql == INTERCHANGE_REPORT_DETAIL_SQL
    assert connection.cursor_instance.parameters == {"nr_seq_analise": 8355, "nr_sequencia": 15}


def test_update_interchange_report_data_updates_editable_fields_and_audit_metadata():
    connection = FakeConnection()
    procedure_date = datetime(2026, 9, 1).date()

    result = update_interchange_report_data(
        connection, 8355, 15, "5", "3071015", procedure_date, "t3590",
    )

    assert result is True
    assert connection.cursor_instance.sql == UPDATE_INTERCHANGE_REPORT_DATA_SQL
    assert connection.cursor_instance.parameters == {
        "nr_seq_analise": 8355,
        "nr_sequencia": 15,
        "ie_origem_proced": "5",
        "cd_procedimento": "3071015",
        "dt_procedimento": procedure_date,
        "nm_usuario": "t3590",
    }
    assert connection.committed is True


def test_create_interchange_report_data_inserts_defaults_and_generated_sequence():
    connection = CreateConnection()
    procedure_date = datetime(2026, 9, 1).date()

    result = create_interchange_report_data(
        connection, 8355, "5", "30701015", procedure_date, "t3590",
    )

    assert result == 42
    assert connection.cursor_instance.sql == INSERT_INTERCHANGE_REPORT_DATA_SQL
    assert connection.cursor_instance.parameters == {
        "nr_sequencia": 42,
        "nr_seq_analise": 8355,
        "ie_origem_proced": "5",
        "cd_procedimento": "30701015",
        "dt_procedimento": procedure_date,
        "nm_usuario": "t3590",
    }
    assert connection.committed is True
    create_interchange_report_data,
