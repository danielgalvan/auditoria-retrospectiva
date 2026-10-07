from datetime import datetime

import oracledb
import pytest

from app.services import interchange_doctor_catalog as service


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


def test_catalog_maps_values_filters_incomplete_rows_and_closes_cursors():
    cursor = FakeCursor(
        [
            (370, "  Médico habilitado  ", "A", "S", " t3590 ", datetime(2026, 10, 5, 9)),
            (371, "Médico sem configuração", "I", "N", None, None),
            (None, "Linha sem código", "A", "N", None, None),
            (372, None, "A", "N", None, None),
        ]
    )
    connection = FakeConnection(cursor)

    result = service.get_interchange_doctor_catalog(connection)

    assert result == [
        {
            "code": "370",
            "name": "Médico habilitado",
            "tasyStatus": "A",
            "active": True,
            "updatedBy": "t3590",
            "updatedAt": "2026-10-05T09:00:00",
        },
        {
            "code": "371",
            "name": "Médico sem configuração",
            "tasyStatus": "I",
            "active": False,
            "updatedBy": None,
            "updatedAt": None,
        },
    ]
    assert cursor.calls[0][0] == "INTERFACE_CADASTRO_MEDICO_INTERCAMBIO_PCK.OBTER_CATALOGO"
    assert cursor.result_cursor.closed is True
    assert cursor.closed is True


def test_catalog_closes_statement_cursor_when_oracle_call_fails():
    cursor = FakeCursor(error=oracledb.DatabaseError("ORA-00942: tabela ausente"))

    with pytest.raises(oracledb.DatabaseError, match="ORA-00942"):
        service.get_interchange_doctor_catalog(FakeConnection(cursor))

    assert cursor.closed is True


@pytest.mark.parametrize(("active", "flag"), [(True, "S"), (False, "N")])
def test_save_serializes_active_flag_commits_and_closes_cursor(active, flag):
    cursor = FakeCursor()
    connection = FakeConnection(cursor)

    service.save_interchange_doctor(connection, 370, active, "t3590")

    assert cursor.calls == [
        (
            "INTERFACE_CADASTRO_MEDICO_INTERCAMBIO_PCK.SALVAR_MEDICO",
            [370, flag, "t3590"],
        )
    ]
    assert connection.committed is True
    assert connection.rolled_back is False
    assert cursor.closed is True


@pytest.mark.parametrize(
    ("message", "error_type", "expected_message"),
    [
        ("ORA-20033: médico ausente", LookupError, "Médico não encontrado"),
        ("ORA-20031: dados obrigatórios", ValueError, "Informe o médico e o usuário"),
        ("ORA-20032: situação inválida", ValueError, "Situação do médico inválida"),
        ("ORA-00942: erro não mapeado", oracledb.DatabaseError, "ORA-00942"),
    ],
)
def test_save_rolls_back_and_maps_oracle_errors(message, error_type, expected_message):
    cursor = FakeCursor(error=oracledb.DatabaseError(message))
    connection = FakeConnection(cursor)

    with pytest.raises(error_type, match=expected_message):
        service.save_interchange_doctor(connection, 370, True, "t3590")

    assert connection.committed is False
    assert connection.rolled_back is True
    assert cursor.closed is True


def test_save_rolls_back_and_reraises_unexpected_error():
    cursor = FakeCursor(error=RuntimeError("falha local"))
    connection = FakeConnection(cursor)

    with pytest.raises(RuntimeError, match="falha local"):
        service.save_interchange_doctor(connection, 370, True, "t3590")

    assert connection.rolled_back is True
    assert cursor.closed is True
