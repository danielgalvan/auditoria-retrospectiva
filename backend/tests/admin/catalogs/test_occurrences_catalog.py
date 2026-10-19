import oracledb
import pytest

from app.services.admin.catalogs import occurrences_catalog as service


class FakeResultCursor:
    def __init__(self, rows):
        self.rows = rows
        self.closed = False

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeVariable:
    def __init__(self):
        self.value = None

    def getvalue(self):
        return self.value


class FakeCursor:
    def __init__(self, rows=(), error=None):
        self.rows = rows
        self.error = error
        self.closed = False
        self.calls = []
        self.result_cursor = None

    def var(self, _type):
        return FakeVariable()

    def callproc(self, procedure, parameters):
        self.calls.append((procedure, parameters))
        if self.error:
            raise self.error
        if parameters and isinstance(parameters[-1], FakeVariable):
            self.result_cursor = FakeResultCursor(self.rows)
            parameters[-1].value = self.result_cursor

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, *cursors):
        self.cursors = list(cursors)
        self.committed = False
        self.rolled_back = False

    def cursor(self):
        return self.cursors.pop(0)

    def commit(self):
        self.committed = True

    def rollback(self):
        self.rolled_back = True


def test_catalog_maps_active_occurrences_and_defaults_missing_configuration():
    cursor = FakeCursor(
        [
            (119, " CM00057 ", " Guia de referência ", " Intercâmbio ", "A", "S"),
            (120, "CM00058", "Ocorrência sem configuração", None, None, "N"),
        ]
    )

    result = service.get_occurrence_catalog(FakeConnection(cursor))

    assert result == [
        {
            "sequence": 119,
            "code": "CM00057",
            "description": "Guia de referência",
            "classification": "Intercâmbio",
            "occurrenceType": "A",
            "enabled": True,
        },
        {
            "sequence": 120,
            "code": "CM00058",
            "description": "Ocorrência sem configuração",
            "classification": "",
            "occurrenceType": None,
            "enabled": False,
        },
    ]
    assert cursor.calls[0][0] == "INTERFACE_CADASTRO_OCORRENCIA_PCK.OBTER_CATALOGO"
    assert cursor.result_cursor.closed is True
    assert cursor.closed is True


def test_catalog_closes_cursor_when_oracle_call_fails():
    cursor = FakeCursor(error=oracledb.DatabaseError("ORA-00942: tabela ausente"))

    with pytest.raises(oracledb.DatabaseError, match="ORA-00942"):
        service.get_occurrence_catalog(FakeConnection(cursor))

    assert cursor.closed is True


def test_rules_include_sequence_to_select_the_rule_in_the_detail_view():
    cursor = FakeCursor([(804, "Regra de validação", None, None, "S")])

    result = service.get_occurrence_rules(FakeConnection(cursor), 119)

    assert result == [
        {
            "sequence": 804,
            "name": "Regra de validação",
            "validFrom": None,
            "validTo": None,
            "current": True,
        }
    ]
    assert cursor.calls[0][0] == "INTERFACE_CADASTRO_OCORRENCIA_PCK.OBTER_REGRAS"
    assert cursor.result_cursor.closed is True
    assert cursor.closed is True


def test_rule_filters_maps_situation_and_material_or_procedure_flags():
    cursor = FakeCursor(
        [
            (9001, "A", "Filtro de material", "S", "N"),
            (9002, "I", "Filtro de procedimento", "N", "S"),
            (9003, "A", "Filtro geral", "N", "N"),
            (9004, "A", "Filtro inconsistente", "S", "S"),
        ]
    )

    result = service.get_occurrence_rule_filters(FakeConnection(cursor), 119, 804)

    assert result == [
        {
            "sequence": 9001,
            "active": True,
            "name": "Filtro de material",
            "type": "Material",
        },
        {
            "sequence": 9002,
            "active": False,
            "name": "Filtro de procedimento",
            "type": "Procedimento",
        },
        {"sequence": 9003, "active": True, "name": "Filtro geral", "type": "Outros"},
        {
            "sequence": 9004,
            "active": True,
            "name": "Filtro inconsistente",
            "type": "Material e procedimento",
        },
    ]
    procedure, parameters = cursor.calls[0]
    assert procedure == "INTERFACE_CADASTRO_OCORRENCIA_PCK.OBTER_FILTROS"
    assert parameters[:2] == [119, 804]
    assert cursor.result_cursor.closed is True
    assert cursor.closed is True


def test_filter_items_maps_procedure_and_material_details():
    procedure_row = [None] * 57
    procedure_row[0:18] = [
        1,
        "P",
        "40302571",
        "Troponina",
        "8031302",
        "Grupo Tuss",
        "27000001",
        "Hemoterapia",
        "80",
        "Área Tuss",
        "1",
        "2ª Consulta",
        None,
        None,
        "1",
        "Procedimentos",
        "C",
        "Calculado",
    ]
    procedure_row[18:22] = [5, 10, None, "Todos"]
    procedure_row[26:30] = ["08:00", "18:00", "U", "Única ou principal"]
    procedure_row[42:48] = ["T", "Todos", "1", "SADT", "3", "Grupo serviço"]

    material_row = [None] * 57
    material_row[0:18] = [
        9,
        "M",
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        None,
        "22",
        "OPME",
        "90010027",
        "Material exemplo",
        "1",
        "Gases medicinais",
        "C",
        "Calculado",
    ]
    material_row[18:20] = [0, 0]
    material_row[30:32] = ["N", "Não"]
    material_row[42:44] = ["T", "Todos"]
    material_row[48:52] = ["S", "Sim", "N", "Não"]
    material_row[52:57] = ["1", "AUT0037 - Centro de infusão", "Fornecedor", "Cooperado", "Não se aplica"]
    cursor = FakeCursor([tuple(procedure_row), tuple(material_row)])

    result = service.get_occurrence_filter_items(FakeConnection(cursor), 119, 804, 9001)

    assert result[0]["type"] == "P"
    assert result[0]["procedureCode"] == "40302571"
    assert result[0]["procedureGroup"] == "Grupo Tuss"
    assert result[0]["minimumValue"] == 5
    assert result[0]["serviceGroup"] == "Grupo serviço"
    assert result[1]["type"] == "M"
    assert result[1]["structureCode"] == "22"
    assert result[1]["materialCode"] == "90010027"
    assert result[1]["expenseTypeDescription"] == "Gases medicinais"
    assert result[1]["unitValueDescription"] == "Sim"
    assert result[1]["materialSequence"] == "1"
    assert result[1]["materialGroup"] == "AUT0037 - Centro de infusão"
    assert result[1]["providerTypeDescription"] == "Fornecedor"
    assert result[1]["providerRelationshipTypeDescription"] == "Cooperado"
    assert result[1]["materialTussDescription"] == "Não se aplica"
    procedure, parameters = cursor.calls[0]
    assert procedure == "INTERFACE_CADASTRO_OCORRENCIA_PCK.OBTER_ITENS_FILTRO"
    assert parameters[:3] == [119, 804, 9001]
    assert cursor.result_cursor.closed is True
    assert cursor.closed is True


@pytest.mark.parametrize(
    ("occurrence_type", "enabled", "expected_flag"),
    [("A", True, "S"), ("P", False, "N"), (None, False, "N")],
)
def test_save_serializes_configuration_and_commits(
    occurrence_type, enabled, expected_flag
):
    cursor = FakeCursor()
    connection = FakeConnection(cursor)

    service.save_occurrence_configuration(
        connection, 119, occurrence_type, enabled, "t3590"
    )

    assert cursor.calls == [
        (
            "INTERFACE_CADASTRO_OCORRENCIA_PCK.SALVAR_CONFIGURACAO",
            [119, occurrence_type, expected_flag, "t3590"],
        )
    ]
    assert connection.committed is True
    assert connection.rolled_back is False
    assert cursor.closed is True


@pytest.mark.parametrize(
    ("message", "error_type", "expected_message"),
    [
        (
            "ORA-20302: tipo inválido",
            ValueError,
            "Selecione um tipo válido antes de habilitar",
        ),
        (
            "ORA-20303: ocorrência inativa",
            LookupError,
            "A ocorrência ativa não foi encontrada",
        ),
        (
            "ORA-20301: configuração inválida",
            ValueError,
            "Os dados da configuração da ocorrência são inválidos",
        ),
        ("ORA-00942: tabela ausente", oracledb.DatabaseError, "ORA-00942"),
    ],
)
def test_save_rolls_back_and_maps_oracle_errors(message, error_type, expected_message):
    cursor = FakeCursor(error=oracledb.DatabaseError(message))
    connection = FakeConnection(cursor)

    with pytest.raises(error_type, match=expected_message):
        service.save_occurrence_configuration(connection, 119, "A", True, "t3590")

    assert connection.committed is False
    assert connection.rolled_back is True
    assert cursor.closed is True


def test_save_rolls_back_unexpected_errors_and_reraises_them():
    cursor = FakeCursor(error=RuntimeError("falha local"))
    connection = FakeConnection(cursor)

    with pytest.raises(RuntimeError, match="falha local"):
        service.save_occurrence_configuration(connection, 119, "A", True, "t3590")

    assert connection.rolled_back is True
    assert cursor.closed is True
