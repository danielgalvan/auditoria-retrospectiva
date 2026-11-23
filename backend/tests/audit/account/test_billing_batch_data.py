from datetime import datetime

from app.services.audit.context.billing_batch_data import get_billing_batch_data


class FakeCursor:
    def __init__(self, row, cooperators=None):
        self.row = row
        self.cooperators = cooperators or []
        self.closed = False

    def execute(self, sql, parameters):
        self.sql = sql
        self.parameters = parameters

    def fetchall(self):
        return self.cooperators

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
            987654321,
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
        "phone": "+55 (41) 3225-5050",
        "email": "",
        "accountCooperators": [],
    }
    assert "authorization" not in result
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


def test_get_billing_batch_data_keeps_cooperators_attached_to_each_account():
    cursor = FakeCursor(
        (
            690,
            1871,
            None,
            None,
            295,
            "Hospital Cooperativa Exemplo",
            None,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
            None,
        ),
        cooperators=[
            (101, "G-1", 17, "Dra. Ana Souza", "F:1"),
            (101, "G-1", 18, "Dra. Ana Souza", "F:1"),
            (102, "G-1", 23, "Dr. Bruno Lima", "F:2"),
            (103, "G-2", None, None, None),
            (104, "G-3", 17, "Dra. Ana Souza", "F:1"),
            (105, "G-4", 30, "Dra. Ana Souza", "F:1"),
            (105, "G-4", 31, "Dr. Bruno Lima", "J:3"),
            (106, "G-5", 32, None, "F:4"),
            (107, "G-6", 33, "Maria", "F:5"),
            (107, "G-6", 34, "Outra Pessoa", "F:5"),
            (108, "G-7", 35, "Maria", "F:6"),
            (108, "G-7", 36, "Maria", "J:7"),
        ],
    )

    result = get_billing_batch_data(FakeConnection(cursor), 8355, 2922)

    assert result["provider"] == "Hospital Cooperativa Exemplo"
    assert result["accountCooperators"] == [
        {"accountNumber": "101", "guideNumber": "G-1", "cooperators": ["Dra. Ana Souza"], "cooperatorStatus": "identified"},
        {"accountNumber": "102", "guideNumber": "G-1", "cooperators": ["Dr. Bruno Lima"], "cooperatorStatus": "identified"},
        {"accountNumber": "103", "guideNumber": "G-2", "cooperators": [], "cooperatorStatus": "not_found"},
        {"accountNumber": "104", "guideNumber": "G-3", "cooperators": ["Dra. Ana Souza"], "cooperatorStatus": "identified"},
        {"accountNumber": "105", "guideNumber": "G-4", "cooperators": [], "cooperatorStatus": "ambiguous"},
        {"accountNumber": "106", "guideNumber": "G-5", "cooperators": [], "cooperatorStatus": "not_found"},
        {"accountNumber": "107", "guideNumber": "G-6", "cooperators": [], "cooperatorStatus": "ambiguous"},
        {"accountNumber": "108", "guideNumber": "G-7", "cooperators": [], "cooperatorStatus": "ambiguous"},
    ]
    assert cursor.parameters == {"nr_seq_analise": 8355}
    assert "PLS_CONTA" in cursor.sql.upper()
    assert "PLS_PRESTADOR" in cursor.sql.upper()
    assert "PLS_COOPERADO" in cursor.sql.upper()
    assert "NR_SEQ_PRESTADOR_EXEC" in cursor.sql.upper()
    assert "PLS_OBTER_DADOS_COOPERADO" in cursor.sql.upper()
    assert "NM_COOPERATIVA" not in cursor.sql.upper()
