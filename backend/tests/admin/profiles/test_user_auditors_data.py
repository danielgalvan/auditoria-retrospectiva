import json

import oracledb
import pytest

from app.services.admin.profiles import user_auditors_data as service


class FakeOutput:
    def __init__(self, value=None):
        self.value = value

    def getvalue(self):
        return self.value


class FakeResultCursor:
    def __init__(self, rows):
        self.rows = rows
        self.closed = False

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeCursor:
    def __init__(self, rows=None, count=0, role=None, error=None):
        self.result_cursor = FakeResultCursor(rows or [])
        self.count = count
        self.role = role
        self.error = error
        self.closed = False
        self.calls = []

    def var(self, variable_type, **_kwargs):
        value = self.result_cursor if variable_type == oracledb.CURSOR else self.count
        return FakeOutput(value)

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))
        if self.error:
            raise self.error
        if name.endswith("OBTER_PAPEL_USUARIO"):
            parameters[-1].value = self.role

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, **cursor_options):
        self.cursor_instance = FakeCursor(**cursor_options)
        self.commits = 0
        self.rollbacks = 0

    def cursor(self):
        return self.cursor_instance

    def commit(self):
        self.commits += 1

    def rollback(self):
        self.rollbacks += 1


def test_get_user_auditor_catalog_maps_configured_unconfigured_and_ineligible_users():
    rows = [
        ("T1", "Ana", "M", "Médica", "S", "S", "S"),
        ("T2", "Bruno", "V", "Visualização", "S", "N", "N"),
        ("T3", "Conta inativa", "E", "Enfermagem", "N", "N", "S"),
    ]
    connection = FakeConnection(rows=rows)

    assert service.get_user_auditor_catalog(connection, " Ana ") == [
        {
            "username": "T1",
            "name": "Ana",
            "role": "M",
            "roleName": "Médica",
            "eligible": True,
            "functionEligible": True,
            "teamMember": True,
            "configured": True,
            "status": "active",
        },
        {
            "username": "T2",
            "name": "Bruno",
            "role": "V",
            "roleName": "Visualização",
            "eligible": True,
            "functionEligible": True,
            "teamMember": False,
            "configured": False,
            "status": "active",
        },
        {
            "username": "T3",
            "name": "Conta inativa",
            "role": "E",
            "roleName": "Enfermagem",
            "eligible": False,
            "functionEligible": False,
            "teamMember": False,
            "configured": True,
            "status": "unavailable",
        },
    ]
    name, parameters = connection.cursor_instance.calls[0]
    assert name.endswith("OBTER_CATALOGO")
    assert parameters[0] == " Ana "
    assert connection.cursor_instance.result_cursor.closed is True
    assert connection.cursor_instance.closed is True


@pytest.mark.parametrize(
    ("role", "expected"),
    [(" G ", "G"), ("X", None), (None, None)],
)
def test_get_user_auditor_role_normalizes_supported_roles(role, expected):
    connection = FakeConnection(role=role)

    assert service.get_user_auditor_role(connection, "t1") == expected
    assert connection.cursor_instance.calls[0][0].endswith("OBTER_PAPEL_USUARIO")
    assert connection.cursor_instance.closed is True


def test_save_user_auditor_roles_sends_compact_json_and_commits():
    connection = FakeConnection(count=2)

    assert service.save_user_auditor_roles(connection, ["T1", "T2"], "E", " gestor ") == 2

    name, parameters = connection.cursor_instance.calls[0]
    assert name.endswith("SALVAR_PAPEIS")
    assert parameters[:3] == ['["T1","T2"]', "E", " gestor "]
    assert parameters[3].getvalue() == 2
    assert connection.commits == 1
    assert connection.rollbacks == 0
    assert connection.cursor_instance.closed is True


def test_delete_user_auditor_roles_sends_compact_json_and_commits():
    connection = FakeConnection(count=1)

    assert service.delete_user_auditor_roles(connection, ["T1"]) == 1

    name, parameters = connection.cursor_instance.calls[0]
    assert name.endswith("EXCLUIR_PAPEIS")
    assert parameters[0] == json.dumps(["T1"], separators=(",", ":"))
    assert parameters[1].getvalue() == 1
    assert connection.commits == 1
    assert connection.rollbacks == 0


@pytest.mark.parametrize(
    ("oracle_code", "error_type", "message"),
    [
        ("ORA-20043", LookupError, "Usuário não encontrado"),
        ("ORA-20044", ValueError, "último usuário Gestão"),
        ("ORA-20045", LookupError, "Configuração de papel"),
        ("ORA-20046", ValueError, "sem duplicidades"),
        ("ORA-20047", ValueError, "Visualização é permitida"),
        ("ORA-20048", ValueError, "Enfermagem e Médica só podem"),
    ],
)
def test_role_mutations_translate_business_errors_and_roll_back(
    oracle_code, error_type, message
):
    connection = FakeConnection(error=oracledb.DatabaseError(f"{oracle_code}: falha"))

    with pytest.raises(error_type, match=message):
        service.save_user_auditor_roles(connection, ["T1"], "M", "GESTOR")

    assert connection.commits == 0
    assert connection.rollbacks == 1
    assert connection.cursor_instance.closed is True


def test_delete_user_auditor_roles_rolls_back_and_propagates_unexpected_errors():
    error = oracledb.DatabaseError("ORA-00942: objeto inexistente")
    connection = FakeConnection(error=error)

    with pytest.raises(oracledb.DatabaseError) as raised:
        service.delete_user_auditor_roles(connection, ["T1"])

    assert raised.value is error
    assert connection.commits == 0
    assert connection.rollbacks == 1
    assert connection.cursor_instance.closed is True


@pytest.mark.parametrize(
    ("operation", "method", "usernames", "role", "updated_by"),
    [
        ("save", service.save_user_auditor_roles, ["T1"], "M", "GESTOR"),
        ("delete", service.delete_user_auditor_roles, ["T1"], None, None),
    ],
)
def test_role_mutations_roll_back_and_propagate_unexpected_errors(
    operation, method, usernames, role, updated_by
):
    error = RuntimeError(f"Falha inesperada ao {operation}")
    connection = FakeConnection(error=error)

    with pytest.raises(RuntimeError) as raised:
        if operation == "save":
            method(connection, usernames, role, updated_by)
        else:
            method(connection, usernames)

    assert raised.value is error
    assert connection.commits == 0
    assert connection.rollbacks == 1
    assert connection.cursor_instance.closed is True
