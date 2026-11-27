from datetime import datetime
import json

from app.services.audit.listing.audit_list_data import get_audit_list_data


class FakeCursor:
    def __init__(
        self,
        beneficiary_type=3,
        attendance_date=None,
        include_attendance_date=False,
    ):
        self.beneficiary_type = beneficiary_type
        self.attendance_date = attendance_date
        self.include_attendance_date = include_attendance_date
        self.closed = False
        self.procedure = None

    def var(self, _):
        return self

    def getvalue(self):
        return self

    def callproc(self, name, parameters):
        self.procedure = (name, parameters)

    def fetchall(self):
        rows = [
            (
                9145,
                2406,
                "Auditor de Teste",
                772,
                1001,
                "220",
                "Guia de consulta",
                "CONTA AMBULATORIAL",
                "Contas de intercâmbio",
                151,
                "Grupo de Teste",
                "Prestador de Teste",
                "Beneficiário de Teste",
                "00320000051987210",
                datetime(2026, 8, 24),
                datetime(2026, 8, 24),
                datetime(2026, 8, 29, 9, 1, 7),
                346.58,
                200,
                50,
                150,
                "Em auditoria",
                datetime(2026, 8, 30, 11, 30),
                self.beneficiary_type,
            )
        ]
        if self.include_attendance_date:
            rows[0] += (self.attendance_date,)
        return rows

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.cursor_instance = cursor

    def cursor(self):
        return self.cursor_instance


def test_get_audit_list_data_reads_package_cursor():
    cursor = FakeCursor()
    result = get_audit_list_data(FakeConnection(cursor))

    assert result[0]["nrSeqAnalise"] == 9145
    assert result[0]["responsible"] == "Auditor de Teste"
    assert result[0]["cardNumber"] == "00320000051987210"
    assert result[0]["endDate"] == "29/08/2026"
    assert result[0]["analysisDeadline"] == "30/08/2026"
    assert result[0]["status"] == "Em auditoria"
    assert result[0]["releasedValue"] == "R$ 150,00"
    assert result[0]["beneficiaryType"] == "interchange"
    assert "attendanceDate" not in result[0]
    assert "priority" not in result[0]
    assert cursor.procedure[0] == "INTERFACE_AUDITORIA_LISTAGEM_PCK.OBTER"
    assert cursor.closed is True


def test_get_audit_list_data_maps_local_and_unknown_beneficiary_types():
    local_result = get_audit_list_data(FakeConnection(FakeCursor(1)))
    unknown_result = get_audit_list_data(FakeConnection(FakeCursor("X")))

    assert local_result[0]["beneficiaryType"] == "local"
    assert unknown_result[0]["beneficiaryType"] is None


def test_get_audit_list_data_maps_attendance_date_from_extended_cursor_contract():
    attendance_date = datetime(2026, 9, 15, 13, 45, 10)
    result = get_audit_list_data(
        FakeConnection(
            FakeCursor(
                attendance_date=attendance_date,
                include_attendance_date=True,
            )
        )
    )

    assert result[0]["attendanceDate"] == "15/09/2026"


def test_get_audit_list_data_sends_all_filters_as_json():
    cursor = FakeCursor()
    get_audit_list_data(
        FakeConnection(cursor),
        nr_seq_analise=9145,
        audit_status="Em auditoria",
        auditor_responsibility="mine",
        current_username="t3590",
        responsible_group=151,
        batch_number=772,
        batch_protocol=1001,
        original_value_from=100,
        original_value_to=500,
        beneficiary_code="00320000051987210",
    )

    payload = json.loads(cursor.procedure[1][0])
    assert payload["nr_seq_analise"] == 9145
    assert payload["audit_status"] == "Em auditoria"
    assert payload["auditor_responsibility"] == "mine"
    assert payload["current_username"] == "t3590"
    assert payload["responsible_group"] == 151
    assert payload["original_value_from"] == 100
    assert payload["original_value_to"] == 500
    assert payload["beneficiary_code"] == "00320000051987210"
