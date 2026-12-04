from datetime import datetime

from app.services.audit.context.audit_authorizations_data import (
    get_audit_authorizations,
)
from app.services.audit.items.billing_items_data import (
    activate_billing_items,
    get_billing_header_data,
    get_billing_general_items,
    get_billing_items,
    has_billing_items_source,
)


class FakeCursor:
    def __init__(self, rows, columns=None):
        self.rows = rows
        self.description = [(column,) for column in columns or []]
        self.closed = False

    def var(self, _):
        return self

    def getvalue(self):
        return getattr(self, "value", self)

    def callproc(self, name, parameters):
        self.procedure = (name, parameters)
        if name.endswith("POSSUI_ORIGEM"):
            self.value = "S" if self.rows else "N"
        elif name.endswith("ATIVAR"):
            self.value = "8751"
        elif name.endswith(
            (
                "OBTER_CONTA_GERAL",
                "OBTER_DETALHES_MATERIAIS",
                "OBTER_DETALHES_PROCEDIMENTOS",
                "OBTER_AUTORIZACOES_FICHA",
            )
        ):
            self.value = self

    def execute(self, sql, parameters=None, **kwargs):
        self.sql = sql
        self.parameters = parameters or kwargs

    def fetchall(self):
        return self.rows

    def fetchone(self):
        return self.rows[0] if self.rows else None

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, *cursors):
        self.cursors = list(cursors)

    def cursor(self):
        return self.cursors.pop(0)


def test_billing_items_returns_the_guide_materialized_in_the_work_table():
    cursor = FakeCursor(
        [
            (
                12890,
                "330",
                330,
                1527,
                1042,
                "LP-778",
                "Internação",
                "Hospital",
                "Médico Solicitante",
                91,
                "V",
                "V",
                100,
                90,
                10,
                85,
                1042,
                "04/09/2026",
                "01/09/2026",
                "10/09/2026",
                "02/09/2026",
                "08/09/2026",
                "03/09/2026",
            )
        ],
        [
            "NR_SEQ_CONTA",
            "CD_GUIA",
            "NR_SEQ_GUIA",
            "NR_SEQ_PROTOCOLO",
            "NR_SEQ_LOTE_FAT",
            "NR_PROTOCOLO_PRESTADOR",
            "DS_TIPO_GUIA",
            "NM_PRESTADOR_EXEC",
            "NM_PRESTADOR_SOLIC",
            "NR_SEQ_PRESTADOR_EXEC",
            "IE_STATUS_ANALISE",
            "IE_STATUS_LEGENDA",
            "VL_APRESENTADO_F",
            "VL_CALCULADO_F",
            "VL_GLOSA_F",
            "VL_LIBERADO_F",
            "NR_LOTE_ANALISE",
            "DT_CRIACAO_LOTE",
            "DT_INICIO_FATURAMENTO",
            "DT_FIM_FATURAMENTO",
            "DT_ENTRADA",
            "DT_ALTA",
            "DT_EMISSAO_GUIA",
        ],
    )

    result = get_billing_items(FakeConnection(cursor), 9795, 1786)

    assert result == [
        {
            "number": "12890",
            "guideNumber": "330",
            "guideSequence": "330",
            "protocolNumber": "1527",
            "batch": "1042",
            "providerProtocolNumber": "LP-778",
            "lotCreationDate": "04/09/2026",
            "periodStart": "01/09/2026",
            "periodEnd": "10/09/2026",
            "admissionDate": "02/09/2026",
            "dischargeDate": "08/09/2026",
            "type": "Internação",
            "provider": "Hospital",
            "requestingProvider": "Médico Solicitante",
            "providerId": "91",
            "status": "V",
            "statusLegend": "V",
            "originalValue": 100,
            "currentValue": 90,
            "auditedValue": 10,
            "releasedValue": 85,
            "guideStatus": "",
            "issuedDate": "03/09/2026",
            "occurrenceCount": 0,
        }
    ]
    assert cursor.procedure[0] == "INTERFACE_AUDITORIA_ITENS_PCK.OBTER_ITENS"
    assert cursor.procedure[1][:2] == [9795, 1786]
    assert cursor.closed is True


def test_billing_items_activation_requires_a_persisted_analysis():
    found_cursor = FakeCursor([(1,)])
    missing_cursor = FakeCursor([])

    assert has_billing_items_source(FakeConnection(found_cursor), 9795) is True
    assert has_billing_items_source(FakeConnection(missing_cursor), 9817) is False
    assert found_cursor.procedure[0].endswith("POSSUI_ORIGEM")
    assert missing_cursor.closed is True


def test_activate_billing_items_calls_package_and_returns_sequence():
    cursor = FakeCursor([])

    result = activate_billing_items(FakeConnection(cursor), 9795, "t3590")

    assert result == 8751
    assert cursor.procedure[0] == "INTERFACE_AUDITORIA_ITENS_PCK.ATIVAR"
    assert cursor.procedure[1][:2] == [9795, "t3590"]
    assert cursor.procedure[1][2] is cursor
    assert cursor.closed is True


def test_billing_general_items_returns_all_ic_rows_without_expense_filter():
    cursor = FakeCursor(
        [
            (
                12506,
                "1545803339",
                4,
                datetime(2026, 9, 11, 10, 33),
                "8",
                "10101012",
                "Consulta",
                326.74,
                1,
                326.74,
                326.74,
                1,
                0,
                0,
                "HM",
                0,
                0,
                0,
                None,
                "Rede Básica",
                "N",
                1,
                "N",
            )
        ],
        [
            "NR_SEQ_CONTA",
            "CD_GUIA",
            "NR_SEQUENCIA",
            "DT_ITEM",
            "IE_ORIGEM_PROCED",
            "CD_ITEM",
            "DS_ITEM",
            "VL_UNITARIO_APRES",
            "QT_APRESENTADA",
            "VL_APRESENTADO",
            "VL_CALCULADO",
            "QT_LIBERADO",
            "VL_DIFERENCA",
            "VL_GLOSA",
            "IE_TIPO_PROCEDIMENTO",
            "QT_RESUMO_ITEM_COBRADO",
            "QT_RESUMO_ITEM_GLOSADO",
            "QT_RESUMO_ITEM_AUTORIZADO",
            "IE_STATUS_ITEM",
            "DS_REDE",
            "IE_HONORARIO",
            "QT_ITEM_PENDENTE",
            "IE_ITEM_ANALISADO",
        ],
    )

    result = get_billing_general_items(FakeConnection(cursor), 9729, 2057)

    assert result == [
        {
            "accountNumber": "12506",
            "guideNumber": "1545803339",
            "id": "4",
            "date": "11/09/2026",
            "startTime": "10:33",
            "table": "8",
            "tableDescription": "",
            "number": "10101012",
            "type": "Consulta",
            "unitValue": 326.74,
            "billedQuantity": 1,
            "currentValue": 326.74,
            "discountedItemQuantity": 0,
            "auditedValue": 0,
            "finalQuantity": 0,
            "finalValue": 326.74,
            "summaryBilledQuantity": 0,
            "summaryDiscountedQuantity": 0,
            "summaryAuthorizedQuantity": 0,
            "pendingItemQuantity": 1,
            "isAnalyzed": False,
            "expenseType": "",
            "procedureType": "HM",
            "isHonorarium": False,
            "materialAccountId": "",
            "procedureAccountId": "",
            "procedureParticipantId": "",
            "occurrenceCount": 0,
            "providerGuideNumber": "",
            "network": "Rede Básica",
            "urgency": "Não",
        }
    ]
    assert cursor.procedure[0] == "INTERFACE_AUDITORIA_ITENS_PCK.OBTER_CONTA_GERAL"
    assert cursor.procedure[1][:2] == [9729, 2057]


def test_billing_general_items_uses_the_analysis_status_quantities_for_each_item():
    cursor = FakeCursor(
        [
            (
                13407,
                "390",
                43,
                None,
                "8",
                "10104020",
                "Procedimento",
                100,
                1,
                100,
                0,
                0,
                100,
                0,
                "P",
                1,
                1,
                0,
                "S",
                "N",
                0,
                "S",
            )
        ],
        [
            "NR_SEQ_CONTA",
            "CD_GUIA",
            "NR_SEQUENCIA",
            "DT_ITEM",
            "IE_ORIGEM_PROCED",
            "CD_ITEM",
            "DS_ITEM",
            "VL_UNITARIO_APRES",
            "QT_APRESENTADA",
            "VL_APRESENTADO",
            "VL_CALCULADO",
            "QT_LIBERADO",
            "VL_DIFERENCA",
            "VL_GLOSA",
            "IE_TIPO_PROCEDIMENTO",
            "QT_RESUMO_ITEM_COBRADO",
            "QT_RESUMO_ITEM_GLOSADO",
            "QT_RESUMO_ITEM_AUTORIZADO",
            "IE_STATUS_ITEM",
            "IE_HONORARIO",
            "QT_ITEM_PENDENTE",
            "IE_ITEM_ANALISADO",
        ],
    )

    result = get_billing_general_items(FakeConnection(cursor), 9881, 2138)

    assert result[0]["auditedValue"] == 100
    assert result[0]["finalValue"] == 0
    assert result[0]["discountedItemQuantity"] == 1
    assert result[0]["finalQuantity"] == 0
    assert result[0]["pendingItemQuantity"] == 0
    assert result[0]["isAnalyzed"] is True


def test_billing_general_items_loads_material_metadata_and_import_fallbacks():
    item = {
        "NR_SEQ_CONTA": 5546,
        "CD_GUIA": "330",
        "NR_SEQUENCIA": 1,
        "DT_ITEM": datetime(2026, 9, 15, 9, 11),
        "IE_ORIGEM_PROCED": "M",
        "CD_ITEM": "",
        "DS_ITEM": "NÃO ENCONTRADO",
        "VL_UNITARIO_APRES": 27.09,
        "QT_APRESENTADA": 3,
        "VL_APRESENTADO": 81.27,
        "VL_CALCULADO": 81.27,
        "QT_LIBERADO": 3,
        "VL_DIFERENCA": 0,
        "VL_GLOSA": 0,
        "IE_TIPO_PROCEDIMENTO": "P",
        "QT_RESUMO_ITEM_COBRADO": 3,
        "QT_RESUMO_ITEM_GLOSADO": 0,
        "QT_RESUMO_ITEM_AUTORIZADO": 3,
        "QT_ITEM_PENDENTE": 0,
        "IE_ITEM_ANALISADO": "S",
        "NR_SEQ_CONTA_MAT": 900,
        "DS_ITEM_IMPORTACAO": "60034335 - Oxigênio, Por Hora",
        "QT_OCORRENCIAS": 2,
    }
    item_cursor = FakeCursor([tuple(item.values())], list(item))
    material_cursor = FakeCursor(
        [
            (
                900,
                None,
                None,
                None,
                "19",
                datetime(2026, 9, 15, 10, 0),
                "fim desconhecido",
            )
        ],
        [
            "NR_SEQUENCIA",
            "CD_MATERIAL_IMP",
            "DS_MATERIAL_IMP",
            "DS_TABELA",
            "CD_TABELA_XML",
            "DT_INICIO_ATEND",
            "DT_FIM_ATEND",
        ],
    )

    result = get_billing_general_items(
        FakeConnection(item_cursor, material_cursor), 3702, 2077
    )[0]

    assert result["number"] == "60034335"
    assert result["type"] == "Oxigênio, Por Hora"
    assert result["table"] == "19"
    assert result["materialStartDateTime"] == "15/09/2026 10:00"
    assert result["materialEndDateTime"] == "fim desconhecido"
    assert result["occurrenceCount"] == 2
    assert item_cursor.procedure[0] == "INTERFACE_AUDITORIA_ITENS_PCK.OBTER_CONTA_GERAL"
    assert item_cursor.closed and material_cursor.closed


def test_billing_general_items_loads_procedure_execution_window_and_import_fallbacks():
    item = {
        "NR_SEQ_CONTA": 5546,
        "CD_GUIA": "330",
        "NR_SEQUENCIA": 2,
        "DT_ITEM": None,
        "IE_ORIGEM_PROCED": None,
        "CD_ITEM": "",
        "DS_ITEM": "Não encontrado",
        "VL_UNITARIO_APRES": 100,
        "QT_APRESENTADA": 1,
        "VL_APRESENTADO": 100,
        "VL_CALCULADO": 100,
        "QT_LIBERADO": 1,
        "QT_ITEM_PENDENTE": 0,
        "IE_ITEM_ANALISADO": "S",
        "VL_DIFERENCA": 0,
        "VL_GLOSA": 0,
        "IE_TIPO_PROCEDIMENTO": "P",
        "IE_TIPO_DESPESA": "4",
        "CD_PROCEDIMENTO": None,
        "DS_ITEM_IMPORTACAO": "40402045 - Facectomia",
        "NR_SEQ_CONTA_PROC": 901,
        "QT_OCORRENCIAS": 0,
    }
    item_cursor = FakeCursor([tuple(item.values())], list(item))
    procedure_cursor = FakeCursor(
        [(901, "15/09/2026 12:00", None)],
        ["NR_SEQUENCIA", "DT_INICIO_PROC", "DT_FIM_PROC"],
    )

    result = get_billing_general_items(
        FakeConnection(item_cursor, procedure_cursor), 3702, 2077
    )[0]

    assert result["number"] == "40402045"
    assert result["type"] == "Facectomia"
    assert result["table"] == "—"
    assert result["procedureStartDateTime"] == "15/09/2026 12:00"
    assert result["procedureEndDateTime"] == ""
    assert procedure_cursor.procedure[0] == (
        "INTERFACE_AUDITORIA_ITENS_PCK.OBTER_DETALHES_PROCEDIMENTOS"
    )
    assert item_cursor.closed and procedure_cursor.closed


def test_billing_header_uses_the_items_transaction():
    cursor = FakeCursor([("Cirúrgica", "Conta hospitalar")])

    result = get_billing_header_data(FakeConnection(cursor), 9812, 1926)

    assert result == {
        "admissionType": "Cirúrgica",
        "billingType": "Conta hospitalar",
    }
    assert cursor.procedure[0] == "INTERFACE_AUDITORIA_ITENS_PCK.OBTER_CABECALHO"
    assert cursor.procedure[1][:2] == [9812, 1926]


def test_authorizations_return_the_guide_number_and_its_linked_request():
    cursor = FakeCursor(
        [
            (
                "Não",
                "CD-330",
                1668,
                datetime(2026, 9, 4, 8, 25, 36),
                datetime(2026, 9, 4, 8, 25, 36),
                None,
                "Não",
                datetime(2026, 10, 4, 8, 23, 51),
            )
        ]
    )

    result = get_audit_authorizations(FakeConnection(cursor), 9795)

    assert result == [
        {
            "biometrics": "Não",
            "guideNumber": "CD-330",
            "requestNumber": "1668",
            "requestedAt": "2026-09-04T08:25:36",
            "authorizedAt": "2026-09-04T08:25:36",
            "injunctionNumber": "",
            "attachmentBatch": "Não",
            "passwordExpiresAt": "2026-10-04T08:23:51",
        }
    ]
    assert cursor.procedure[0] == (
        "INTERFACE_AUDITORIA_AUTORIZACOES_PCK.OBTER_AUTORIZACOES_FICHA"
    )
    assert cursor.procedure[1][0] == 9795
    assert cursor.closed is True
