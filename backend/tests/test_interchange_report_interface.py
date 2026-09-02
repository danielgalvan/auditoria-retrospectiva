from datetime import datetime

from app.services.interchange_report_interface import (
    INTERCHANGE_REPORT_INTERFACE_DELETE_SQL,
    INTERCHANGE_REPORT_INTERFACE_INSERT_SQL,
    INTERCHANGE_REPORT_INTERFACE_SELECT_SQL,
    INTERCHANGE_REPORT_INTERFACE_UPDATE_SQL,
    delete_interchange_report_interface,
    get_interchange_report_interface,
    save_interchange_report_interface,
)


class FakeCursor:
    def __init__(self, results):
        self.results = iter(results)
        self.executed = []
        self.closed = False
        self.rowcount = 1

    def execute(self, sql, parameters=None):
        self.executed.append((sql, parameters))

    def fetchone(self):
        return next(self.results)

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, results):
        self.cursor_instance = FakeCursor(results)
        self.committed = False
        self.rolled_back = False

    def cursor(self):
        return self.cursor_instance

    def commit(self):
        self.committed = True

    def rollback(self):
        self.rolled_back = True


SAVED_REPORT_ROW = (
    41,
    "S",
    datetime(2026, 9, 2, 8, 30),
    datetime(2026, 9, 2, 11, 30),
    "Maria da Silva",
        "REQ-20",
    "1586532",
    datetime(2026, 9, 1, 10, 0),
    datetime(2026, 9, 2, 9, 0),
    "35 anos",
)


def test_get_interchange_report_interface_maps_the_saved_header():
    connection = FakeConnection([SAVED_REPORT_ROW])

    assert get_interchange_report_interface(connection, 1720, 7260) == {
        "reportId": "41",
        "partialAccount": True,
        "periodStart": "2026-09-02T08:30",
        "periodEnd": "2026-09-02T11:30",
        "patientName": "Maria da Silva",
        "requirementNumber": "REQ-20",
        "beneficiaryCode": "1586532",
        "admissionAt": "2026-09-01T10:00",
        "dischargeAt": "2026-09-02T09:00",
        "patientAge": "35 anos",
        "procedures": [],
    }
    assert connection.cursor_instance.executed == [
        (INTERCHANGE_REPORT_INTERFACE_SELECT_SQL, {"nr_seq_analise": 1720, "nr_seq_conta": 7260}),
    ]
    assert connection.cursor_instance.closed is True


def test_save_interchange_report_interface_inserts_when_no_header_exists():
    connection = FakeConnection([None, (41,), SAVED_REPORT_ROW])
    data = {
        "nr_seq_conta": 7260,
        "ie_conta_parcial": True,
        "dt_periodo_inicio": datetime(2026, 9, 2, 8, 30),
        "dt_periodo_fim": None,
        "nm_beneficiario": "Maria da Silva",
        "nr_requisicao": "",
        "cd_beneficiario": "1586532",
        "dt_internacao": None,
        "dt_alta": None,
        "ds_idade": "35 anos",
    }

    saved = save_interchange_report_interface(connection, 1720, data, "t3590")

    assert saved["reportId"] == "41"
    assert connection.committed is True
    assert any(sql == INTERCHANGE_REPORT_INTERFACE_INSERT_SQL for sql, _ in connection.cursor_instance.executed)
    insert_parameters = next(
        parameters
        for sql, parameters in connection.cursor_instance.executed
        if sql == INTERCHANGE_REPORT_INTERFACE_INSERT_SQL
    )
    assert insert_parameters["nr_sequencia"] == 41
    assert insert_parameters["nr_seq_analise"] == 1720
    assert insert_parameters["ie_conta_parcial"] == "S"
    assert insert_parameters["nm_usuario"] == "t3590"


def test_save_interchange_report_interface_updates_an_existing_header():
    connection = FakeConnection([SAVED_REPORT_ROW, SAVED_REPORT_ROW])
    data = {
        "nr_seq_conta": 7260,
        "ie_conta_parcial": False,
        "dt_periodo_inicio": None,
        "dt_periodo_fim": None,
        "nm_beneficiario": "Maria da Silva",
        "nr_requisicao": "REQ-20",
        "cd_beneficiario": "1586532",
        "dt_internacao": None,
        "dt_alta": None,
        "ds_idade": "35 anos",
    }

    save_interchange_report_interface(connection, 1720, data, "t3590")

    update_parameters = next(
        parameters
        for sql, parameters in connection.cursor_instance.executed
        if sql == INTERCHANGE_REPORT_INTERFACE_UPDATE_SQL
    )
    assert update_parameters["nr_sequencia"] == 41
    assert update_parameters["ie_conta_parcial"] == "N"
    assert "nr_seq_conta" not in update_parameters
    assert "nr_seq_analise" not in update_parameters
    assert connection.committed is True


def test_delete_interchange_report_interface_removes_the_saved_header():
    connection = FakeConnection([])

    assert delete_interchange_report_interface(connection, 1720, 7260) is True
    assert connection.cursor_instance.executed == [
        (
            INTERCHANGE_REPORT_INTERFACE_DELETE_SQL,
            {"nr_seq_analise": 1720, "nr_seq_conta": 7260},
        ),
    ]
    assert connection.committed is True
    assert connection.cursor_instance.closed is True
    delete_interchange_report_interface,
