from app.services.audit.context.beneficiary_data import get_beneficiary_data


class FakeCursor:
    description = [
        ("NR_SEQ_ANALISE",),
        ("NR_SEQ_SEGURADO",),
        ("NM_BENEFICIARIO",),
        ("DS_IDADE_BENEF",),
        ("DS_TIPO_ACOMODACAO_BENEF",),
        ("SEXO",),
    ]

    def __init__(self, row):
        self.row = row
        self.executed_sql = None
        self.executed_params = None
        self.closed = False

    def execute(self, sql, params):
        self.executed_sql = sql
        self.executed_params = params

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


def test_get_beneficiary_data_returns_normalized_response_and_uses_bind_parameter():
    cursor = FakeCursor(
        (
            8338,
            140208,
            "Gabriella Silva",
            "32 anos",
            "Individual",
            "Feminino",
            "00320000051987210",
        )
    )

    result = get_beneficiary_data(FakeConnection(cursor), 8338, 2923)

    assert result == {
        "beneficiary": "Gabriella Silva",
        "codBeneficiario": "140208",
        "cardNumber": "00320000051987210",
        "age": "32 anos",
        "gender": "Feminino",
        "accommodationType": "Individual",
    }
    assert (
        cursor.procedure_name == "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_BENEFICIARIO"
    )
    assert cursor.closed is True


def test_get_beneficiary_data_returns_none_and_closes_cursor_when_not_found():
    cursor = FakeCursor(None)

    result = get_beneficiary_data(FakeConnection(cursor), 8332, 2923)

    assert result is None
    assert (
        cursor.procedure_name == "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_BENEFICIARIO"
    )
    assert cursor.closed is True
