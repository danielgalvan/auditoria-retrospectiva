from datetime import datetime

from app.services.audit_search_data import (
    AUDIT_SEARCH_SQL,
    build_search_parameters,
    execute_audit_search,
)


class FakeVariable:
    def __init__(self):
        self.value = None

    def setvalue(self, _, value):
        self.value = value

    def getvalue(self):
        return self.value


class FakeCursor:
    description = [
        ("NR_SEQ_ANALISE",), ("NR_ID_TRANSACAO",), ("DS_STATUS",), ("RESPONSAVEL",),
        ("LOTE",), ("PROTOCOLO",), ("GUIA_OPERADORA",), ("TIPO",),
        ("ORIGEM_ANALISE",), ("NR_SEQ_GRUPO_AUDITOR",), ("GRUPO_RESPONSAVEL",),
        ("PRESTADOR",), ("BENEFICIARIO",), ("COD_BENEFICIARIO",),
        ("DT_RECEBIMENTO",), ("DT_INICIO",), ("DT_FIM",), ("VL_APRESENTADO",),
        ("VL_CALCULADO",), ("VL_GLOSA",), ("VL_LIBERADO",),
    ]

    def __init__(self):
        self.closed = False
        self.variable = FakeVariable()
        self.commands = []

    def var(self, _):
        return self.variable

    def callproc(self, name, params):
        self.procedure = (name, params)
        params[3].value = 2551

    def execute(self, sql, params):
        self.commands.append((sql, params))
        self.sql = sql
        self.params = params

    def fetchall(self):
        return [(
            9145, 2551, "Em auditoria", "Auditor de Teste", 772, 1001, "220",
            "Guia de consulta", "Contas de intercâmbio", 151, "Grupo de Teste",
            "Prestador de Teste", "Beneficiário de Teste", 287,
            datetime(2026, 8, 24), datetime(2026, 8, 24), datetime(2026, 8, 29),
            346.58, 200, 50, 150,
        )]

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self):
        self.cursor_instance = FakeCursor()

    def cursor(self):
        return self.cursor_instance


def test_build_search_parameters_replicates_audit_number_and_date_behavior():
    result = build_search_parameters({
        "nr_seq_analise": 9145,
        "guide_type": "3",
        "responsible_group": 151,
        "batch_number": 772,
        "batch_protocol": 1001,
        "beneficiary_code": 287,
        "provider_code": 42,
        "status_codes": ["A", "G"],
        "analysis_situation": 1,
        "audit_username": "t3590",
        "analysis_origin_scope": "local",
        "operator_guide": "220",
        "date_filter": "1",
        "date_from": "2026-08-01",
        "date_to": "2026-08-30",
    })

    assert "nr_seq_analise=9145" in result
    assert "ie_tipo_guia=3" in result
    assert "nr_seq_prestador=42" in result
    assert "ds_status=and IE_STATUS in ('A','G')" in result
    assert "situacao_analise_rg.ItemIndex=1" in result
    assert "nm_usuario_audit=t3590" in result
    assert "ie_origem_analise_in=1,2,4,5,6,7,8" in result
    assert "situacao_analise_rg.ItemIndex=0" not in result
    assert "analise_lib_automatic_cb.checked=0" in result
    assert result.count("ie_tipo_data_rg.ItemIndex=1") == 2
    assert "dt_de=1/8/2026" in result
    assert "dt_ate=30/8/2026" in result


def test_build_search_parameters_omits_empty_dates_when_no_date_filter_is_selected():
    result = build_search_parameters({"batch_number": 772})

    assert "dt_de=" not in result
    assert "dt_ate=" not in result


def test_build_search_parameters_accepts_date_values_from_the_main_screen():
    result = build_search_parameters({
        "date_filter": "receivedDate",
        "date_from": "2026-08-01",
        "date_to": "2026-08-30",
    })

    assert result.count("ie_tipo_data_rg.ItemIndex=4") == 1
    assert "dt_de=1/8/2026" in result
    assert "dt_ate=30/8/2026" in result


def test_execute_audit_search_calls_tasy_and_reads_only_returned_transaction():
    connection = FakeConnection()

    transaction_id, audits, parameters = execute_audit_search(
        connection,
        {"nr_seq_analise": 9145},
        "t3590",
        1,
        previous_transaction_id=2550,
    )

    cursor = connection.cursor_instance
    assert transaction_id == 2551
    assert cursor.procedure[0] == "ALIMENTA_TB_BUSCA_ANALISE_JS"
    assert cursor.procedure[1][1:3] == ["t3590", 1]
    assert "nr_seq_analise=9145" in parameters
    assert cursor.sql == AUDIT_SEARCH_SQL
    assert cursor.params == {"nr_id_transacao": 2551, "value_filter": None, "amount_from": None, "amount_to": None}
    assert "WHERE a.nr_id_transacao = :nr_id_transacao" in AUDIT_SEARCH_SQL
    assert "MAX(atual.nr_id_transacao)" not in AUDIT_SEARCH_SQL
    assert "ELSE proto.dt_recebimento" in AUDIT_SEARCH_SQL
    assert "prec.dt_apresentacao_lote" in AUDIT_SEARCH_SQL
    assert "analise.dt_liberacao_analise AS dt_fim" in AUDIT_SEARCH_SQL
    assert "ORDER BY a.dt_analise DESC" in AUDIT_SEARCH_SQL
    assert audits[0]["nrSeqAnalise"] == 9145
    assert cursor.closed is True


def test_execute_audit_search_binds_the_selected_value_range():
    connection = FakeConnection()

    execute_audit_search(
        connection,
        {"value_filter": "releasedValue", "amount_from": 100, "amount_to": 200},
        "t3590",
        1,
    )

    assert connection.cursor_instance.params == {
        "nr_id_transacao": 2551,
        "value_filter": "releasedValue",
        "amount_from": 100,
        "amount_to": 200,
    }
