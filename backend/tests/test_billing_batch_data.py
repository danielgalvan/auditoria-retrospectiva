from datetime import datetime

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
    cursor = FakeCursor(
        (
            690,
            "Assoc Hospit de Prot A Infancia Dr Raul Carneiro",
            3094502,
            datetime(2026, 8, 3),
            datetime(2026, 8, 21),
            datetime(2026, 8, 26),
            "operador_cadastro",
            "Operador Cadastro",
            None,
            "55",
            "41",
            "4132255050",
            None,
        )
    )

    result = get_billing_batch_data(FakeConnection(cursor), 8355, 2922)

    assert result == {
        "batchNumber": "690",
        "provider": "Assoc Hospit de Prot A Infancia Dr Raul Carneiro",
        "invoice": "3094502",
        "billingDate": "03/08/2026",
        "billingStartDate": "21/08/2026",
        "billingEndDate": "26/08/2026",
        "registrationUser": "Operador Cadastro",
        "authorization": "N/A",
        "phone": "+55 (41) 3225-5050",
        "email": "N/A",
    }
    assert cursor.sql == BILLING_BATCH_DATA_SQL
    assert cursor.parameters == {"nr_seq_analise": 8355, "nr_id_transacao": 2922}
    assert "transacao_solicitada" in BILLING_BATCH_DATA_SQL
    assert "ultima_transacao" in BILLING_BATCH_DATA_SQL
    assert cursor.closed is True


def test_get_billing_batch_data_uses_login_when_registration_user_description_is_empty():
    cursor = FakeCursor(
        (
            690,
            "Prestador de teste",
            3094502,
            datetime(2026, 8, 3),
            datetime(2026, 8, 21),
            datetime(2026, 8, 26),
            "operador_cadastro",
            None,
            None,
            None,
            None,
            None,
            None,
        )
    )

    result = get_billing_batch_data(FakeConnection(cursor), 8355, 2922)

    assert result["registrationUser"] == "operador_cadastro"
