from datetime import datetime

from app.services.audit_authorizations_data import (
    AUTHORIZATIONS_SQL,
    get_account_guide_number,
    get_audit_authorizations,
)
from app.services.billing_items_data import BILLING_ITEMS_SQL, get_billing_items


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
        [(12890, 330, 1527, 1042, "Internação", "Hospital", 91, "A", 100, 90, 10)]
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
        }
    ]
    assert cursor.sql == BILLING_ITEMS_SQL
    assert cursor.parameters == {"nr_seq_analise": 9795, "nr_id_transacao": 1786}
    assert cursor.closed is True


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
