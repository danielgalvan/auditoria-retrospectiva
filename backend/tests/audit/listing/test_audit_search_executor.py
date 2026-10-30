from datetime import datetime

from app.services.audit.listing.audit_search_executor import execute_audit_search


class FakeVariable:
    def __init__(self):
        self.value = None

    def setvalue(self, _, value):
        self.value = value

    def getvalue(self):
        return self.value


class FakeResultCursor:
    def __init__(self):
        self.closed = False

    def fetchall(self):
        return [
            (
                9145,
                "Auditor",
                772,
                "Guia",
                "Grupo",
                "Prestador",
                "Cooperativa",
                "Origem",
                datetime(2026, 8, 24),
                datetime(2026, 8, 24),
                None,
                100,
                90,
                10,
                80,
                "Em auditoria",
                None,
                1871,
                295,
                "Aglaci",
                11,
                None,
                "CONTA AMBULATORIAL",
                datetime(2026, 8, 30),
            )
        ]

    def close(self):
        self.closed = True


class FakeCursor:
    def __init__(self):
        self.closed = False
        self.procedure = None

    def var(self, _):
        return FakeVariable()

    def callproc(self, name, params):
        self.procedure = (name, params)
        self.initial_transaction_id = params[3].value
        params[3].value = 2551
        params[4].value = FakeResultCursor()

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self):
        self.cursor_instance = FakeCursor()

    def cursor(self):
        return self.cursor_instance


def test_execute_audit_search_calls_wrapper_and_reads_its_cursor():
    connection = FakeConnection()

    transaction_id, audits, parameters, total_count = execute_audit_search(
        connection,
        {"nr_seq_analise": 9145},
        "t3590",
        1,
        42,
        previous_transaction_id=2550,
    )

    cursor = connection.cursor_instance
    assert transaction_id == 2551
    assert cursor.procedure[0] == "INTERFACE_OBTER_TB_BUSCA_LISTAGEM"
    assert cursor.procedure[1][1:3] == ["t3590", 1]
    assert "interface_cd_perfil_ativo=42" in cursor.procedure[1][0]
    assert cursor.initial_transaction_id == 2550
    assert "nr_seq_analise=9145" in parameters
    assert audits[0]["nrSeqAnalise"] == 9145
    assert audits[0]["analysisDeadline"] == "30/08/2026"
    assert total_count == 1
    assert cursor.closed is True


def test_execute_audit_search_passes_filters_to_the_wrapper():
    connection = FakeConnection()

    execute_audit_search(
        connection,
        {"value_filter": "releasedValue", "amount_from": 100, "amount_to": 200},
        "t3590",
        1,
        42,
    )

    parameters = connection.cursor_instance.procedure[1][0]
    assert "situacao_analise_rg.ItemIndex=0" in parameters
    assert "valor_filtro=releasedValue" in parameters
    assert "valor_de=100" in parameters
    assert "valor_ate=200" in parameters
