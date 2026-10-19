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
