from datetime import datetime

import pytest

from app.services.audit.occurrences.audit_observations_data import (
    create_account_observation,
    create_audit_observation,
    delete_account_observation,
    delete_audit_observation,
    get_audit_observations,
    update_account_observation,
    update_audit_observation,
)


class FakeOutVariable:
    def __init__(self):
        self.value = None

    def getvalue(self):
        return self.value


class FakeRowsCursor:
    def __init__(self, rows, error=None):
        self.rows = rows
        self.error = error
        self.closed = False

    def fetchall(self):
        if self.error:
            raise self.error
        return self.rows

    def close(self):
        self.closed = True


class FakeProcedureCursor:
    def __init__(self, audit_rows=None, account_rows=None, create_result=731):
        self.audit_rows = audit_rows
        self.account_rows = account_rows
        self.create_result = create_result
        self.variables = []
        self.calls = []
        self.closed = False
        self.error = None

    def var(self, _variable_type):
        variable = FakeOutVariable()
        self.variables.append(variable)
        return variable

    def callproc(self, procedure, parameters):
        self.calls.append((procedure, parameters))
        if self.error:
            raise self.error
        if procedure.endswith(".OBTER"):
            parameters[2].value = self.audit_rows
            parameters[3].value = self.account_rows
        elif ".CRIAR_" in procedure:
            parameters[-1].value = self.create_result

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self._cursor = cursor
        self.commits = 0

    def cursor(self):
        return self._cursor

    def commit(self):
        self.commits += 1


def test_get_observations_maps_both_scopes_and_falls_back_for_optional_columns():
    audit_cursor = FakeRowsCursor(
        [
            (
                "auditor1",
                datetime(2026, 9, 25, 9, 30),
                "Nota da auditoria",
                "Linha da auditoria",
                11,
                None,
                None,
                None,
                None,
                None,
                "Nome Auditor",
            ),
            ("auditor2", None, None, None, 12),
            ("", None, "", "", 13, None, None, None, None, None, None),
        ]
    )
    account_cursor = FakeRowsCursor(
        [
            (
                "Nota da conta",
                "Linha da conta",
                9001,
                21,
                datetime(2026, 9, 24, 15, 5),
                "conta1",
                None,
                None,
                None,
                None,
                None,
                "Nome Conta",
            ),
            (None, None, None, 22, None, "conta2", None, "legado2"),
            (None, None, None, 23, None, None, None, "legado3"),
            (None, None, None, 24, None, None, None, None),
        ]
    )
    procedure_cursor = FakeProcedureCursor(audit_cursor, account_cursor)
    connection = FakeConnection(procedure_cursor)

    result = get_audit_observations(connection, 9805, 13043)

    assert result == {
        "audit": [
            {
                "username": "auditor1",
                "userDisplayName": "Nome Auditor",
                "registeredAt": "2026-09-25T09:30:00",
                "observation": "Nota da auditoria",
                "observationGrid": "Linha da auditoria",
                "sequence": 11,
            },
            {
                "username": "auditor2",
                "userDisplayName": "auditor2",
                "registeredAt": None,
                "observation": "",
                "observationGrid": "",
                "sequence": 12,
            },
            {
                "username": "",
                "userDisplayName": "",
                "registeredAt": None,
                "observation": "",
                "observationGrid": "",
                "sequence": 13,
            },
        ],
        "account": [
            {
                "observation": "Nota da conta",
                "observationGrid": "Linha da conta",
                "materialAccountSequence": 9001,
                "sequence": 21,
                "updatedAt": "2026-09-24T15:05:00",
                "username": "conta1",
                "userDisplayName": "Nome Conta",
            },
            {
                "observation": "",
                "observationGrid": "",
                "materialAccountSequence": None,
                "sequence": 22,
                "updatedAt": None,
                "username": "conta2",
                "userDisplayName": "conta2",
            },
            {
                "observation": "",
                "observationGrid": "",
                "materialAccountSequence": None,
                "sequence": 23,
                "updatedAt": None,
                "username": "legado3",
                "userDisplayName": "legado3",
            },
            {
                "observation": "",
                "observationGrid": "",
                "materialAccountSequence": None,
                "sequence": 24,
                "updatedAt": None,
                "username": "",
                "userDisplayName": "",
            },
        ],
    }
    assert procedure_cursor.calls[0][0] == "INTERFACE_AUDITORIA_OBSERVACOES_PCK.OBTER"
    assert procedure_cursor.calls[0][1][:2] == [9805, 13043]
    assert audit_cursor.closed is True
    assert account_cursor.closed is True
    assert procedure_cursor.closed is True


def test_get_observations_returns_empty_lists_and_closes_empty_cursors():
    audit_cursor = FakeRowsCursor([])
    account_cursor = FakeRowsCursor([])
    procedure_cursor = FakeProcedureCursor(audit_cursor, account_cursor)

    assert get_audit_observations(FakeConnection(procedure_cursor), 9805, 13043) == {
        "audit": [],
        "account": [],
    }
    assert audit_cursor.closed is True
    assert account_cursor.closed is True
    assert procedure_cursor.closed is True


def test_get_observations_closes_all_cursors_when_mapping_fails():
    audit_cursor = FakeRowsCursor([], error=RuntimeError("falha ao ler cursor"))
    account_cursor = FakeRowsCursor([])
    procedure_cursor = FakeProcedureCursor(audit_cursor, account_cursor)

    with pytest.raises(RuntimeError, match="falha ao ler cursor"):
        get_audit_observations(FakeConnection(procedure_cursor), 9805, 13043)

    assert audit_cursor.closed is True
    assert account_cursor.closed is True
    assert procedure_cursor.closed is True


def test_get_observations_closes_main_cursor_when_package_fails_before_opening_outputs():
    procedure_cursor = FakeProcedureCursor()
    procedure_cursor.error = RuntimeError("falha na package")

    with pytest.raises(RuntimeError, match="falha na package"):
        get_audit_observations(FakeConnection(procedure_cursor), 9805, 13043)

    assert procedure_cursor.closed is True


@pytest.mark.parametrize(
    ("function", "scope", "procedure"),
    [
        (create_audit_observation, 9805, "CRIAR_AUDITORIA"),
        (create_account_observation, 13043, "CRIAR_CONTA"),
    ],
)
def test_create_observation_calls_scope_package_and_commits(function, scope, procedure):
    cursor = FakeProcedureCursor(create_result=[731])
    connection = FakeConnection(cursor)

    result = function(connection, scope, "Observação nova", "t3590")

    assert result == 731
    assert cursor.calls[0][0] == f"INTERFACE_AUDITORIA_OBSERVACOES_PCK.{procedure}"
    assert cursor.calls[0][1][:3] == [scope, "Observação nova", "t3590"]
    assert connection.commits == 1
    assert cursor.closed is True


@pytest.mark.parametrize(
    ("function", "scope", "procedure"),
    [
        (update_audit_observation, 9805, "ALTERAR_AUDITORIA"),
        (update_account_observation, 13043, "ALTERAR_CONTA"),
    ],
)
def test_update_observation_calls_scope_package_and_commits(function, scope, procedure):
    cursor = FakeProcedureCursor()
    connection = FakeConnection(cursor)

    function(connection, scope, 731, "Observação alterada", "t3590")

    assert cursor.calls[0] == (
        f"INTERFACE_AUDITORIA_OBSERVACOES_PCK.{procedure}",
        [scope, 731, "Observação alterada", "t3590"],
    )
    assert connection.commits == 1
    assert cursor.closed is True


@pytest.mark.parametrize(
    ("function", "scope", "procedure"),
    [
        (delete_audit_observation, 9805, "EXCLUIR_AUDITORIA"),
        (delete_account_observation, 13043, "EXCLUIR_CONTA"),
    ],
)
def test_delete_observation_calls_scope_package_and_commits(function, scope, procedure):
    cursor = FakeProcedureCursor()
    connection = FakeConnection(cursor)

    function(connection, scope, 731)

    assert cursor.calls[0] == (
        f"INTERFACE_AUDITORIA_OBSERVACOES_PCK.{procedure}",
        [scope, 731],
    )
    assert connection.commits == 1
    assert cursor.closed is True


@pytest.mark.parametrize(
    "function",
    [
        create_audit_observation,
        create_account_observation,
    ],
)
def test_create_observation_closes_cursor_and_does_not_commit_on_oracle_error(function):
    cursor = FakeProcedureCursor()
    cursor.error = RuntimeError("erro Oracle")
    connection = FakeConnection(cursor)

    with pytest.raises(RuntimeError, match="erro Oracle"):
        function(connection, 13043, "Observação", "t3590")

    assert connection.commits == 0
    assert cursor.closed is True


@pytest.mark.parametrize(
    ("function", "arguments"),
    [
        (update_audit_observation, (9805, 731, "Observação", "t3590")),
        (update_account_observation, (13043, 731, "Observação", "t3590")),
        (delete_audit_observation, (9805, 731)),
        (delete_account_observation, (13043, 731)),
    ],
)
def test_update_and_delete_close_cursor_and_do_not_commit_on_oracle_error(
    function, arguments
):
    cursor = FakeProcedureCursor()
    cursor.error = RuntimeError("erro Oracle")
    connection = FakeConnection(cursor)

    with pytest.raises(RuntimeError, match="erro Oracle"):
        function(connection, *arguments)

    assert connection.commits == 0
    assert cursor.closed is True
