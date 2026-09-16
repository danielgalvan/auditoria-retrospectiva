from app.services.beneficiary_data import BENEFICIARY_DATA_SQL, get_beneficiary_data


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

    def fetchone(self):
        return self.row

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.cursor_instance = cursor

    def cursor(self):
        return self.cursor_instance


def test_get_beneficiary_data_returns_normalized_response_and_uses_bind_parameter():
    cursor = FakeCursor(
        (8338, 140208, "Gabriella Silva", "32 anos", "Individual", "Feminino")
    )

    result = get_beneficiary_data(FakeConnection(cursor), 8338, 2923)

    assert result == {
        "beneficiary": "Gabriella Silva",
        "codBeneficiario": "140208",
        "age": "32 anos",
        "gender": "Feminino",
        "accommodationType": "Individual",
    }
    assert cursor.executed_sql == BENEFICIARY_DATA_SQL
    assert cursor.executed_params == {"nr_seq_analise": 8338, "nr_id_transacao": 2923}
    assert ":nr_seq_analise" in BENEFICIARY_DATA_SQL
    assert "pls_analise_conta_temp" in BENEFICIARY_DATA_SQL
    assert ":nr_id_transacao" in BENEFICIARY_DATA_SQL
    assert "transacao_solicitada" in BENEFICIARY_DATA_SQL
    assert "ultima_transacao" in BENEFICIARY_DATA_SQL
    assert cursor.closed is True


def test_get_beneficiary_data_returns_none_and_closes_cursor_when_not_found():
    cursor = FakeCursor(None)

    result = get_beneficiary_data(FakeConnection(cursor), 8332, 2923)

    assert result is None
    assert cursor.executed_params == {"nr_seq_analise": 8332, "nr_id_transacao": 2923}
    assert cursor.closed is True
