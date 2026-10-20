from datetime import date, datetime

import oracledb
import pytest

from app.services.admin.catalogs import tiss_glosa_reasons_catalog as service
from app.services.common.oracle_values import iso_date_value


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

    def setvalue(self, _position, value):
        self.value = value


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
        if procedure.endswith(".OBTER_CATALOGO"):
            self.result_cursor = FakeResultCursor(self.rows)
            parameters[0].value = self.result_cursor
        elif procedure.endswith((".SALVAR_HABILITACAO", ".SALVAR_CONFIGURACAO")):
            parameters[-1].value = 3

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


def test_get_catalog_maps_fields_and_closes_both_cursors():
    row = (17, " 1005 ", " Atendimento anterior ", "S", " T3590 ", datetime(2026, 10, 13, 9, 30))
    cursor = FakeCursor([row])
    connection = FakeConnection(cursor)

    result = service.get_tiss_glosa_reason_catalog(connection)

    assert result == [
        {
            "sequence": 17,
            "code": "1005",
            "description": "Atendimento anterior",
            "enabled": True,
            "updatedBy": "T3590",
            "updatedAt": "2026-10-13T09:30:00",
        }
    ]
    assert cursor.calls[0][0] == "INTERFACE_CADASTRO_MOTIVO_GLOSA_TISS_PCK.OBTER_CATALOGO"
    assert cursor.result_cursor.closed is True
    assert cursor.closed is True
    assert iso_date_value(date(2026, 10, 13)) == "2026-10-13"
    assert iso_date_value("legacy date") == "legacy date"
    assert iso_date_value(None) is None


def test_get_catalog_maps_opinion_setting_from_extended_package_row():
    cursor = FakeCursor(
        [(17, "1005", "Atendimento anterior", "S", "S", "ANA", date(2026, 10, 13))]
    )

    result = service.get_tiss_glosa_reason_catalog(FakeConnection(cursor))

    assert result[0] == {
        "sequence": 17,
        "code": "1005",
        "description": "Atendimento anterior",
        "enabled": True,
        "requiresOpinion": True,
        "updatedBy": "ANA",
        "updatedAt": "2026-10-13",
    }


def test_get_catalog_closes_cursor_when_oracle_call_fails():
    cursor = FakeCursor(error=oracledb.DatabaseError("ORA-00942: tabela ausente"))

    with pytest.raises(oracledb.DatabaseError, match="ORA-00942"):
        service.get_tiss_glosa_reason_catalog(FakeConnection(cursor))

    assert cursor.closed is True


def test_save_serializes_sequences_commits_and_returns_updated_count():
    cursor = FakeCursor()
    connection = FakeConnection(cursor)

    count = service.set_tiss_glosa_reasons_enabled(connection, [17, 18], True, "t3590")

    procedure, parameters = cursor.calls[0]
    assert procedure == "INTERFACE_CADASTRO_MOTIVO_GLOSA_TISS_PCK.SALVAR_HABILITACAO"
    assert parameters[0].value == "[17,18]"
    assert parameters[1:3] == ["S", "t3590"]
    assert count == 3
    assert connection.committed is True
    assert connection.rolled_back is False
    assert cursor.closed is True


def test_save_opinion_setting_preserves_enabled_setting_and_commits():
    cursor = FakeCursor()
    connection = FakeConnection(cursor)

    count = service.set_tiss_glosa_reasons_opinion_required(connection, [17, 18], True, "ana")

    procedure, parameters = cursor.calls[0]
    assert procedure == "INTERFACE_CADASTRO_MOTIVO_GLOSA_TISS_PCK.SALVAR_CONFIGURACAO"
    assert parameters[0].value == "[17,18]"
    assert parameters[1:4] == [None, "S", "ana"]
    assert count == 3
    assert connection.committed is True


def test_save_both_settings_in_one_call():
    cursor = FakeCursor()

    service.set_tiss_glosa_reasons_configuration(
        FakeConnection(cursor), [17], False, True, "ana"
    )

    procedure, parameters = cursor.calls[0]
    assert procedure == "INTERFACE_CADASTRO_MOTIVO_GLOSA_TISS_PCK.SALVAR_CONFIGURACAO"
    assert parameters[1:4] == ["N", "S", "ana"]


@pytest.mark.parametrize(
    ("message", "error_type", "expected_message"),
    [
        ("ORA-20213: motivo não disponível", LookupError, "não estão disponíveis"),
        ("ORA-20211: entrada inválida", ValueError, "dados de habilitação"),
        ("ORA-20212: lista inválida", ValueError, "dados de habilitação"),
        ("ORA-00942: erro inesperado", oracledb.DatabaseError, "ORA-00942"),
    ],
)
def test_save_rolls_back_and_maps_database_errors(message, error_type, expected_message):
    cursor = FakeCursor(error=oracledb.DatabaseError(message))
    connection = FakeConnection(cursor)

    with pytest.raises(error_type, match=expected_message):
        service.set_tiss_glosa_reasons_enabled(connection, [17], False, "t3590")

    assert connection.committed is False
    assert connection.rolled_back is True
    assert cursor.closed is True


def test_save_rolls_back_unexpected_errors_and_reraises_them():
    cursor = FakeCursor(error=RuntimeError("falha local"))
    connection = FakeConnection(cursor)

    with pytest.raises(RuntimeError, match="falha local"):
        service.set_tiss_glosa_reasons_enabled(connection, [17], True, "t3590")

    assert connection.rolled_back is True
    assert cursor.closed is True
