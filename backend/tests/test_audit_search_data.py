from datetime import datetime
from decimal import Decimal

from app.services.audit_search_data import (
    _filter_value_rows,
    _sort_rows_by_analysis_desc,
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


class FakeResultCursor:
    def __init__(self):
        self.closed = False

    def fetchall(self):
        return [(
            9145, "Auditor de Teste", 772, "Guia de consulta", "Grupo de Teste",
            "Prestador de Teste", "Cooperativa", "Contas de intercâmbio",
            datetime(2026, 8, 24), datetime(2026, 8, 24), datetime(2026, 8, 29),
            346.58, 200, 50, 150, "Em auditoria", "SITUACAO_ANALISE",
            1871, 295, "Aglaci", 11, datetime(2026, 8, 24), "CONTA AMBULATORIAL",
        )]

    def close(self):
        self.closed = True


class FakeCursor:

    def __init__(self):
        self.closed = False
        self.variables = []
        self.commands = []

    def var(self, _):
        variable = FakeVariable()
        self.variables.append(variable)
        return variable

    def callproc(self, name, params):
        self.procedure = (name, params)
        params[3].value = 2551
        params[4].value = FakeResultCursor()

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


def test_build_search_parameters_sends_generated_audit_status_codes_separately():
    result = build_search_parameters({
        "status_codes": ["AUDITORIA_TECNICA_FINALIZADA", "ETAPA_ANTERIOR_AUDITORIA_TECNICA"],
    })

    assert "ie_tipo_situacao=AUDITORIA_TECNICA_FINALIZADA,ETAPA_ANTERIOR_AUDITORIA_TECNICA" in result
    assert "ds_status=" not in result


def test_build_search_parameters_accepts_date_values_from_the_main_screen():
    result = build_search_parameters({
        "date_filter": "receivedDate",
        "date_from": "2026-08-01",
        "date_to": "2026-08-30",
    })

    assert result.count("ie_tipo_data_rg.ItemIndex=4") == 1
    assert "dt_de=1/8/2026" in result
    assert "dt_ate=30/8/2026" in result


def test_execute_audit_search_calls_wrapper_and_reads_its_cursor():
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
    assert cursor.procedure[0] == "INTERFACE_OBTER_TB_BUSCA_LISTAGEM"
    assert cursor.procedure[1][1:3] == ["t3590", 1]
    assert "nr_seq_analise=9145" in parameters
    assert audits[0]["nrSeqAnalise"] == 9145
    assert audits[0]["nrIdTransacao"] == 2551
    assert audits[0]["releasedValue"] == "R$ 150,00"
    assert audits[0]["protocol"] == "1871"
    assert audits[0]["operatorGuide"] == "295"
    assert audits[0]["beneficiary"] == "Aglaci"
    assert audits[0]["accountType"] == "CONTA AMBULATORIAL"
    assert cursor.closed is True


def test_execute_audit_search_passes_filters_to_the_wrapper():
    connection = FakeConnection()

    execute_audit_search(
        connection,
        {"value_filter": "releasedValue", "amount_from": 100, "amount_to": 200},
        "t3590",
        1,
    )

    parameters = connection.cursor_instance.procedure[1][0]
    assert "situacao_analise_rg.ItemIndex=0" in parameters
    assert connection.cursor_instance.procedure[0] == "INTERFACE_OBTER_TB_BUSCA_LISTAGEM"


def test_filter_value_rows_applies_selected_amount_range():
    rows = [
        (9145, None, None, None, None, None, None, None, None, None, None, 100, 50, 20, 80, None),
        (9146, None, None, None, None, None, None, None, None, None, None, 300, 250, 40, 260, None),
    ]

    filtered = _filter_value_rows(rows, "releasedValue", Decimal("100"), Decimal("300"))

    assert [row[0] for row in filtered] == [9146]


def test_sort_rows_by_analysis_desc_orders_the_highest_analysis_first():
    rows = [
        (9145, None),
        (9320, None),
        (9012, None),
    ]

    sorted_rows = _sort_rows_by_analysis_desc(rows)

    assert [row[0] for row in sorted_rows] == [9320, 9145, 9012]
