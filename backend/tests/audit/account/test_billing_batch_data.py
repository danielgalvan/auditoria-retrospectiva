from datetime import datetime

from app.services.audit.context.billing_batch_data import get_billing_batch_data


class FakeCursor:
    def __init__(self, row):
        self.row = row
        self.closed = False

    def execute(self, sql, parameters):
        self.sql = sql
        self.parameters = parameters

    def var(self, _type):
        return FakeVariable()

    def callproc(self, name, parameters):
        self.procedure_name = name
        parameters[-1].setvalue(0, FakeResultCursor(self.row))

    def fetchone(self):
        return self.row

    def close(self):
        self.closed = True


class FakeVariable:
    def setvalue(self, _position, value):
        self.value = value

    def getvalue(self):
        return self.value


class FakeResultCursor:
    def __init__(self, row):
        self.row = row

    def fetchone(self):
        return self.row

    def close(self):
        pass


class FakeConnection:
    def __init__(self, cursor):
        self.cursor_instance = cursor

    def cursor(self):
        return self.cursor_instance


def test_get_billing_batch_data_returns_lot_protocol_sequence():
    cursor = FakeCursor(
        (
            690,
            1871,
            6447874,
            131402,
            295,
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
        "protocol": "1871",
        "providerGuideNumber": "6447874",
        "providerBatchNumber": "131402",
        "guideNumber": "295",
        "provider": "Assoc Hospit de Prot A Infancia Dr Raul Carneiro",
        "invoice": "3094502",
        "billingDate": "03/08/2026",
        "billingStartDate": "21/08/2026",
        "billingEndDate": "26/08/2026",
        "registrationUser": "Operador Cadastro",
        "authorization": "",
        "phone": "+55 (41) 3225-5050",
        "email": "",
    }
    assert (
        cursor.procedure_name
        == "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_LOTE_FATURAMENTO"
    )
    assert cursor.closed is True


def test_get_billing_batch_data_uses_login_when_registration_user_description_is_empty():
    cursor = FakeCursor(
        (
            690,
            None,
            None,
            None,
            None,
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

    assert result["protocol"] == ""
    assert result["guideNumber"] == ""
    assert result["phone"] == ""
    assert result["registrationUser"] == "operador_cadastro"
