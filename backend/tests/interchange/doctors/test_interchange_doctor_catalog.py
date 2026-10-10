from datetime import datetime

import oracledb
import pytest

from app.services.interchange.doctors import interchange_doctor_catalog as service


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
            (
                370,
                "  Usuário habilitado  ",
                " t3590 ",
                "A",
                "Gestão",
                "S",
                " gestor ",
                datetime(2026, 10, 5, 9),
            ),
            (371, "Usuário sem configuração", "u371", "I", "Enfermagem", "N", None, None),
            (None, "Linha sem código", "u-no-code", "A", "Médica", "N", None, None),
            (372, None, "u372", "A", "Enfermagem", "N", None, None),
        ]
    )
    connection = FakeConnection(cursor)

    result = service.get_interchange_doctor_catalog(connection)

    assert result == [
        {
            "code": "370",
            "name": "Usuário habilitado",
            "username": "t3590",
            "tasyStatus": "A",
            "role": "Gestão",
            "active": True,
            "updatedBy": "gestor",
            "updatedAt": "2026-10-05T09:00:00",
        },
        {
            "code": "371",
            "name": "Usuário sem configuração",
            "username": "u371",
            "tasyStatus": "I",
            "role": "Enfermagem",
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


def test_nurse_physician_links_map_values_filter_missing_nurses_and_close_cursors():
    cursor = FakeCursor(
        [
            (101, 205, "  Dra. Ana  ", " ana ", "S"),
            (102, None, None, None, "N"),
            (None, 206, "Sem enfermeiro", "sem-enfermeiro", "S"),
        ]
    )
    connection = FakeConnection(cursor)

    assert service.get_interchange_nurse_physician_links(connection) == [
        {
            "nurseMemberSequence": "101",
            "doctorMemberSequence": "205",
            "doctorName": "Dra. Ana",
            "doctorUsername": "ana",
            "active": True,
        },
        {
            "nurseMemberSequence": "102",
            "doctorMemberSequence": None,
            "doctorName": None,
            "doctorUsername": None,
            "active": False,
        },
    ]
    assert cursor.calls[0][0] == "INTERFACE_CADASTRO_MEDICO_INTERCAMBIO_PCK.OBTER_VINCULOS"
    assert cursor.result_cursor.closed is True
    assert cursor.closed is True


def test_nurse_physician_link_query_closes_cursor_when_oracle_call_fails():
    cursor = FakeCursor(error=oracledb.DatabaseError("ORA-00942: tabela ausente"))

    with pytest.raises(oracledb.DatabaseError, match="ORA-00942"):
        service.get_interchange_nurse_physician_links(FakeConnection(cursor))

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
        ("ORA-20033: membro ausente", LookupError, "Usuário não encontrado"),
        (
            "ORA-20031: dados obrigatórios",
            ValueError,
            "Informe o usuário e quem está efetuando a alteração",
        ),
        ("ORA-20032: situação inválida", ValueError, "Situação do usuário inválida"),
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


def test_save_roles_applies_one_role_to_selected_users_in_one_transaction():
    cursor = FakeCursor()
    connection = FakeConnection(cursor)

    updated_count = service.save_interchange_doctor_roles(
        connection, [370, 289], "M", "t3590"
    )

    assert updated_count == 2
    assert cursor.calls == [
        (
            "INTERFACE_CADASTRO_MEDICO_INTERCAMBIO_PCK.SALVAR_PAPEL",
            [370, "M", "t3590"],
        ),
        (
            "INTERFACE_CADASTRO_MEDICO_INTERCAMBIO_PCK.SALVAR_PAPEL",
            [289, "M", "t3590"],
        ),
    ]
    assert connection.committed is True
    assert connection.rolled_back is False
    assert cursor.closed is True


def test_save_roles_rolls_back_entire_batch_when_one_member_fails():
    cursor = FakeCursor(error=oracledb.DatabaseError("ORA-20033: membro ausente"))
    connection = FakeConnection(cursor)

    with pytest.raises(LookupError, match="Usuário não encontrado"):
        service.save_interchange_doctor_roles(connection, [370, 999], "G", "t3590")

    assert connection.committed is False
    assert connection.rolled_back is True
    assert cursor.closed is True


@pytest.mark.parametrize(
    ("message", "error_type", "expected_message"),
    [
        ("ORA-20034: papel inválido", ValueError, "Papel do usuário inválido"),
        ("ORA-00942: erro não mapeado", oracledb.DatabaseError, "ORA-00942"),
    ],
)
def test_save_roles_rolls_back_and_maps_database_errors(
    message, error_type, expected_message
):
    cursor = FakeCursor(error=oracledb.DatabaseError(message))
    connection = FakeConnection(cursor)

    with pytest.raises(error_type, match=expected_message):
        service.save_interchange_doctor_roles(connection, [370], "G", "t3590")

    assert connection.committed is False
    assert connection.rolled_back is True
    assert cursor.closed is True


@pytest.mark.parametrize(("active", "flag"), [(True, "S"), (False, "N")])
def test_save_nurse_physician_link_commits_and_closes_cursor(active, flag):
    cursor = FakeCursor()
    connection = FakeConnection(cursor)

    service.save_interchange_nurse_physician_link(connection, 101, 205, active, "t3590")

    assert cursor.calls == [
        (
            "INTERFACE_CADASTRO_MEDICO_INTERCAMBIO_PCK.SALVAR_VINCULO",
            [101, 205, flag, "t3590"],
        )
    ]
    assert connection.committed is True
    assert connection.rolled_back is False
    assert cursor.closed is True


@pytest.mark.parametrize(
    ("message", "error_type", "expected_message"),
    [
        ("ORA-20035: enfermeiro inválido", ValueError, "não é um enfermeiro"),
        ("ORA-20036: médico inválido", ValueError, "não é um médico"),
        ("ORA-20037: médico obrigatório", ValueError, "Selecione um médico"),
        ("ORA-00942: erro não mapeado", oracledb.DatabaseError, "ORA-00942"),
    ],
)
def test_save_nurse_physician_link_rolls_back_and_maps_oracle_errors(
    message, error_type, expected_message
):
    cursor = FakeCursor(error=oracledb.DatabaseError(message))
    connection = FakeConnection(cursor)

    with pytest.raises(error_type, match=expected_message):
        service.save_interchange_nurse_physician_link(connection, 101, 205, True, "t3590")

    assert connection.committed is False
    assert connection.rolled_back is True
    assert cursor.closed is True


def test_save_nurse_physician_link_rolls_back_and_reraises_unexpected_error():
    cursor = FakeCursor(error=RuntimeError("falha local"))
    connection = FakeConnection(cursor)

    with pytest.raises(RuntimeError, match="falha local"):
        service.save_interchange_nurse_physician_link(connection, 101, None, False, "t3590")

    assert connection.rolled_back is True
    assert cursor.closed is True
