from datetime import datetime

from app.services.audit_list_data import AUDIT_LIST_DATA_SQL, get_audit_list_data


class FakeCursor:
    description = [
        ("NR_SEQ_ANALISE",), ("NR_ID_TRANSACAO",), ("DS_STATUS",), ("RESPONSAVEL",), ("LOTE",),
        ("PROTOCOLO",), ("GUIA_OPERADORA",), ("TIPO",), ("TIPO_CONTA",), ("ORIGEM_ANALISE",),
        ("NR_SEQ_GRUPO_AUDITOR",), ("GRUPO_RESPONSAVEL",), ("PRESTADOR",),
        ("BENEFICIARIO",), ("COD_BENEFICIARIO",), ("DT_RECEBIMENTO",),
        ("DT_INICIO",), ("DT_FIM",), ("VL_APRESENTADO",),
        ("VL_CALCULADO",), ("VL_GLOSA",), ("VL_LIBERADO",),
    ]

    def __init__(self):
        self.closed = False

    def execute(self, sql, parameters):
        self.sql = sql
        self.parameters = parameters

    def fetchall(self):
        return [
            (
                9145, 2406, "Em auditoria", "Auditor de Teste", 772, 1001, "220",
                "Guia de consulta", "CONTA AMBULATORIAL", "Contas de intercâmbio", 151, "Grupo de Teste", "Prestador de Teste",
                "Beneficiário de Teste", 287, datetime(2026, 8, 24),
                datetime(2026, 8, 24), datetime(2026, 8, 29),
                346.58, 200, 50, 150,
            )
        ]

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.cursor_instance = cursor

    def cursor(self):
        return self.cursor_instance


def test_get_audit_list_data_returns_oracle_values_for_the_table():
    cursor = FakeCursor()

    result = get_audit_list_data(FakeConnection(cursor))

    assert result == [{
        "nrSeqAnalise": 9145,
        "nrIdTransacao": 2406,
        "status": "Em auditoria",
        "responsible": "Auditor de Teste",
        "batch": "772",
        "protocol": "1001",
        "operatorGuide": "220",
        "type": "Guia de consulta",
        "accountType": "CONTA AMBULATORIAL",
        "analysisOrigin": "Contas de intercâmbio",
        "group": "Grupo de Teste",
        "provider": "Prestador de Teste",
        "beneficiary": "Beneficiário de Teste",
        "codBeneficiario": "287",
        "receivedDate": "24/08/2026",
        "startDate": "24/08/2026",
        "endDate": "29/08/2026",
        "presentedValue": "R$ 346,58",
        "calculatedValue": "R$ 200,00",
        "discountedValue": "R$ 50,00",
        "releasedValue": "R$ 150,00",
        "priority": "—",
        "category": "—",
    }]
    assert cursor.sql == AUDIT_LIST_DATA_SQL
    assert cursor.parameters == {
        "nr_seq_analise": None,
        "guide_type": None,
        "audit_status": None,
        "auditor_responsibility": "all",
        "current_username": None,
        "responsible_group": None,
        "batch_number": None,
        "batch_protocol": None,
        "provider_name": None,
        "original_value_from": None,
        "original_value_to": None,
        "date_filter": None,
        "date_from": None,
        "date_to": None,
        "beneficiary_code": None,
        "beneficiary_name": None,
        "operator_guide": None,
        "release_audit_alert": 0,
        "analysis_origin": None,
    }
    assert "THEN obter_desc_usuario(grupo_conta.nm_auditor_atual)" in AUDIT_LIST_DATA_SQL
    assert "ELSE COALESCE(obter_desc_usuario(a.nm_usuario), a.nm_usuario)" not in AUDIT_LIST_DATA_SQL
    assert "COALESCE(a.nm_prestador_f, a.nm_cooperativa)" not in AUDIT_LIST_DATA_SQL
    assert "SELECT MAX(grupo_atual.nr_sequencia)" in AUDIT_LIST_DATA_SQL
    assert "WHERE atual.nr_sequencia = a.nr_sequencia" in AUDIT_LIST_DATA_SQL
    assert ":nr_seq_analise IS NULL OR a.nr_sequencia = :nr_seq_analise" in AUDIT_LIST_DATA_SQL
    assert ":guide_type IS NULL OR a.ds_tipo_guia = :guide_type" in AUDIT_LIST_DATA_SQL
    assert ":audit_status IS NULL OR a.ds_status = :audit_status" in AUDIT_LIST_DATA_SQL
    assert ":batch_number IS NULL OR a.nr_seq_lote_protocolo = :batch_number" in AUDIT_LIST_DATA_SQL
    assert ":batch_protocol IS NULL OR a.nr_seq_protocolo = :batch_protocol" in AUDIT_LIST_DATA_SQL
    assert ":original_value_from IS NULL OR a.ds_vl_apresentado >= :original_value_from" in AUDIT_LIST_DATA_SQL
    assert ":original_value_to IS NULL OR a.ds_vl_apresentado <= :original_value_to" in AUDIT_LIST_DATA_SQL
    assert "WHEN 'receivedDate' THEN CASE" in AUDIT_LIST_DATA_SQL
    assert "ELSE proto.dt_recebimento" in AUDIT_LIST_DATA_SQL
    assert "prec.dt_apresentacao_lote" in AUDIT_LIST_DATA_SQL
    assert "WHEN 'startDate' THEN a.dt_analise" in AUDIT_LIST_DATA_SQL
    assert "WHEN 'endDate' THEN analise.dt_liberacao_analise" in AUDIT_LIST_DATA_SQL
    assert "analise.dt_liberacao_analise AS dt_fim" in AUDIT_LIST_DATA_SQL
    assert "ORDER BY a.dt_analise DESC" in AUDIT_LIST_DATA_SQL
    assert ":beneficiary_code IS NULL OR a.nr_seq_segurado = :beneficiary_code" in AUDIT_LIST_DATA_SQL
    assert "UPPER(a.nm_segurado) LIKE '%' || UPPER(:beneficiary_name) || '%'" in AUDIT_LIST_DATA_SQL
    assert ":operator_guide IS NULL OR a.cd_guia = :operator_guide" in AUDIT_LIST_DATA_SQL
    assert ":release_audit_alert = 0 OR a.dt_prazo_analise < TRUNC(SYSDATE) + 1" in AUDIT_LIST_DATA_SQL
    assert ":analysis_origin IS NULL OR a.ds_origem_analise = :analysis_origin" in AUDIT_LIST_DATA_SQL
    assert "UPPER(a.nm_prestador_f) LIKE '%' || UPPER(:provider_name) || '%'" in AUDIT_LIST_DATA_SQL
    assert ":responsible_group IS NULL OR a.nr_seq_grupo_auditor = :responsible_group" in AUDIT_LIST_DATA_SQL
    assert ":auditor_responsibility = 'mine'" in AUDIT_LIST_DATA_SQL
    assert cursor.closed is True


def test_get_audit_list_data_binds_the_audit_number_filter():
    cursor = FakeCursor()

    get_audit_list_data(FakeConnection(cursor), 9145)

    assert cursor.parameters == {
        "nr_seq_analise": 9145,
        "guide_type": None,
        "audit_status": None,
        "auditor_responsibility": "all",
        "current_username": None,
        "responsible_group": None,
        "batch_number": None,
        "batch_protocol": None,
        "provider_name": None,
        "original_value_from": None,
        "original_value_to": None,
        "date_filter": None,
        "date_from": None,
        "date_to": None,
        "beneficiary_code": None,
        "beneficiary_name": None,
        "operator_guide": None,
        "release_audit_alert": 0,
        "analysis_origin": None,
    }


def test_get_audit_list_data_binds_the_responsibility_filter():
    cursor = FakeCursor()

    get_audit_list_data(
        FakeConnection(cursor),
        auditor_responsibility="mine",
        current_username="t3076",
    )

    assert cursor.parameters == {
        "nr_seq_analise": None,
        "guide_type": None,
        "audit_status": None,
        "auditor_responsibility": "mine",
        "current_username": "t3076",
        "responsible_group": None,
        "batch_number": None,
        "batch_protocol": None,
        "provider_name": None,
        "original_value_from": None,
        "original_value_to": None,
        "date_filter": None,
        "date_from": None,
        "date_to": None,
        "beneficiary_code": None,
        "beneficiary_name": None,
        "operator_guide": None,
        "release_audit_alert": 0,
        "analysis_origin": None,
    }


def test_get_audit_list_data_binds_the_guide_type_filter():
    cursor = FakeCursor()

    get_audit_list_data(FakeConnection(cursor), guide_type="Guia de SP/SADT")

    assert cursor.parameters["guide_type"] == "Guia de SP/SADT"


def test_get_audit_list_data_binds_the_responsible_group_filter():
    cursor = FakeCursor()

    get_audit_list_data(FakeConnection(cursor), responsible_group=151)

    assert cursor.parameters["responsible_group"] == 151


def test_get_audit_list_data_binds_the_status_filter():
    cursor = FakeCursor()

    get_audit_list_data(FakeConnection(cursor), audit_status="Em auditoria")

    assert cursor.parameters["audit_status"] == "Em auditoria"


def test_get_audit_list_data_binds_the_batch_number_filter():
    cursor = FakeCursor()

    get_audit_list_data(FakeConnection(cursor), batch_number=772)

    assert cursor.parameters["batch_number"] == 772


def test_get_audit_list_data_binds_the_batch_protocol_filter():
    cursor = FakeCursor()

    get_audit_list_data(FakeConnection(cursor), batch_protocol=1001)

    assert cursor.parameters["batch_protocol"] == 1001


def test_get_audit_list_data_binds_the_provider_name_filter():
    cursor = FakeCursor()

    get_audit_list_data(FakeConnection(cursor), provider_name="Hospital")

    assert cursor.parameters["provider_name"] == "Hospital"


def test_get_audit_list_data_binds_the_original_value_range_filters():
    cursor = FakeCursor()

    get_audit_list_data(FakeConnection(cursor), original_value_from=1000.5, original_value_to=5000)

    assert cursor.parameters["original_value_from"] == 1000.5
    assert cursor.parameters["original_value_to"] == 5000


def test_get_audit_list_data_binds_the_date_range_filter():
    cursor = FakeCursor()
    date_from = datetime(2026, 8, 1).date()
    date_to = datetime(2026, 8, 31).date()

    get_audit_list_data(
        FakeConnection(cursor),
        date_filter="receivedDate",
        date_from=date_from,
        date_to=date_to,
    )

    assert cursor.parameters["date_filter"] == "receivedDate"
    assert cursor.parameters["date_from"] == "2026-08-01"
    assert cursor.parameters["date_to"] == "2026-08-31"


def test_get_audit_list_data_binds_the_beneficiary_and_operator_guide_filters():
    cursor = FakeCursor()

    get_audit_list_data(
        FakeConnection(cursor),
        beneficiary_code=287,
        beneficiary_name="Beneficiário de Teste",
        operator_guide="220",
    )

    assert cursor.parameters["beneficiary_code"] == 287
    assert cursor.parameters["beneficiary_name"] == "Beneficiário de Teste"
    assert cursor.parameters["operator_guide"] == "220"


def test_get_audit_list_data_binds_the_release_audit_alert_filter():
    cursor = FakeCursor()

    get_audit_list_data(FakeConnection(cursor), release_audit_alert=True)

    assert cursor.parameters["release_audit_alert"] == 1


def test_get_audit_list_data_binds_the_analysis_origin_filter():
    cursor = FakeCursor()

    get_audit_list_data(FakeConnection(cursor), analysis_origin="Contas de intercâmbio")

    assert cursor.parameters["analysis_origin"] == "Contas de intercâmbio"
