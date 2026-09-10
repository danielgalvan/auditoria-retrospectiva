from datetime import datetime

from app.services.audit_authorizations_data import (
    AUTHORIZATIONS_SQL,
    get_account_guide_number,
    get_audit_authorizations,
)
from app.services.billing_items_data import (
    BILLING_ITEMS_SOURCE_SQL,
    BILLING_ITEMS_SQL,
    BILLING_GUIDE_ITEMS_SQL,
    BILLING_HEADER_SQL,
    get_billing_header_data,
    get_billing_guide_items,
    get_billing_items,
    has_billing_items_source,
)


class FakeCursor:
    def __init__(self, rows):
        self.rows = rows
        self.closed = False

    def execute(self, sql, parameters=None, **kwargs):
        self.sql = sql
        self.parameters = parameters or kwargs

    def fetchall(self):
        return self.rows

    def fetchone(self):
        return self.rows[0] if self.rows else None

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, *cursors):
        self.cursors = list(cursors)

    def cursor(self):
        return self.cursors.pop(0)


def test_billing_items_returns_the_guide_materialized_in_the_work_table():
    cursor = FakeCursor(
        [
            (
                12890,
                330,
                1527,
                1042,
                "Internação",
                "Hospital",
                91,
                "A",
                100,
                90,
                10,
                "Autorizado",
                "04/09/2026",
            )
        ]
    )

    result = get_billing_items(FakeConnection(cursor), 9795, 1786)

    assert result == [
        {
            "number": "12890",
            "guideNumber": "330",
            "protocolNumber": "1527",
            "batch": "1042",
            "type": "Internação",
            "provider": "Hospital",
            "providerId": "91",
            "status": "A",
            "originalValue": 100,
            "currentValue": 90,
            "auditedValue": 10,
            "guideStatus": "Autorizado",
            "issuedDate": "04/09/2026",
        }
    ]
    assert cursor.sql == BILLING_ITEMS_SQL
    assert cursor.parameters == {"nr_seq_analise": 9795, "nr_id_transacao": 1786}
    assert cursor.closed is True


def test_billing_items_activation_requires_a_persisted_analysis():
    found_cursor = FakeCursor([(1,)])
    missing_cursor = FakeCursor([])

    assert has_billing_items_source(FakeConnection(found_cursor), 9795) is True
    assert has_billing_items_source(FakeConnection(missing_cursor), 9817) is False
    assert found_cursor.sql == BILLING_ITEMS_SOURCE_SQL
    assert found_cursor.parameters == {"nr_seq_analise": 9795}
    assert missing_cursor.closed is True


def test_billing_guide_items_returns_ic_rows_with_the_detail_columns():
    cursor = FakeCursor(
        [
            (
                330, 77, "04/09/2026", "08:25", "8", "TUSS", "10101012", "Consulta",
                150, "2", 1, 150, 1, 15, 0, 135, "2",
            )
        ]
    )

    result = get_billing_guide_items(FakeConnection(cursor), 9795, 1786)

    assert result == [{
        "guideNumber": "330", "id": "77", "date": "04/09/2026", "startTime": "08:25",
        "table": "8", "tableDescription": "TUSS", "number": "10101012", "type": "Consulta", "unitValue": 150,
        "port": "2", "billedQuantity": 1, "currentValue": 150,
        "discountedItemQuantity": 1, "auditedValue": 15, "finalQuantity": 0, "finalValue": 135,
        "expenseType": "2",
    }]
    assert cursor.sql == BILLING_GUIDE_ITEMS_SQL


def test_billing_header_uses_the_items_transaction():
    cursor = FakeCursor([("Cirúrgica", "Conta hospitalar")])

    result = get_billing_header_data(FakeConnection(cursor), 9812, 1926)

    assert result == {
        "admissionType": "Cirúrgica",
        "billingType": "Conta hospitalar",
    }
    assert cursor.sql == BILLING_HEADER_SQL
    assert cursor.parameters == {"nr_seq_analise": 9812, "nr_id_transacao": 1926}


def test_authorizations_keep_all_fields_returned_by_the_tasy_activation():
    cursor = FakeCursor(
        [
            (
                "Não",
                330,
                1668,
                datetime(2026, 9, 4, 8, 25, 36),
                datetime(2026, 9, 4, 8, 25, 36),
                None,
                "Não",
                datetime(2026, 10, 4, 8, 23, 51),
            )
        ]
    )

    result = get_audit_authorizations(FakeConnection(cursor), 330)

    assert result == [
        {
            "biometrics": "Não",
            "guideNumber": "330",
            "requestNumber": "1668",
            "requestedAt": "2026-09-04T08:25:36",
            "authorizedAt": "2026-09-04T08:25:36",
            "injunctionNumber": "",
            "attachmentBatch": "Não",
            "passwordExpiresAt": "2026-10-04T08:23:51",
        }
    ]
    assert cursor.sql == AUTHORIZATIONS_SQL
    assert cursor.parameters == {"nr_seq_guia": 330}
    assert cursor.closed is True


def test_account_guide_number_is_scoped_to_the_selected_audit():
    cursor = FakeCursor([(330,)])

    result = get_account_guide_number(FakeConnection(cursor), 9795, 12890)

    assert result == 330
    assert cursor.parameters == {"audit_number": 9795, "account_number": 12890}
    assert cursor.closed is True
