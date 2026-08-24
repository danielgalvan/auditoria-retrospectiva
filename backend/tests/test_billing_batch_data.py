from app.services.billing_batch_data import (
    BILLING_BATCH_DATA_SQL,
    get_billing_batch_data,
)


class FakeCursor:
    def __init__(self, row):
        self.row = row
        self.closed = False

    def execute(self, sql, parameters):
        self.sql = sql
        self.parameters = parameters

    def fetchone(self):
        return self.row

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.cursor_instance = cursor

    def cursor(self):
        return self.cursor_instance


def test_get_billing_batch_data_returns_lot_protocol_sequence():
    cursor = FakeCursor((690, "Assoc Hospit de Prot A Infancia Dr Raul Carneiro", None))

    result = get_billing_batch_data(FakeConnection(cursor), 8355)

    assert result == {
        "batchNumber": "690",
        "provider": "Assoc Hospit de Prot A Infancia Dr Raul Carneiro",
        "authorization": "N/A",
    }
    assert cursor.sql == BILLING_BATCH_DATA_SQL
    assert cursor.parameters == {"nr_seq_analise": 8355}
    assert cursor.closed is True
