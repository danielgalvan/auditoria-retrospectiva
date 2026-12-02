import pytest

from app.services.audit.items.audit_group_access import (
    get_second_consultation_edit_code,
    has_active_regular_audit_group_access,
    has_active_second_consultation_group_access,
    is_second_consultation_group_auditor,
    profile_can_edit_audits,
)


class Cursor:
    def __init__(self, result):
        self.result = result
        self.function_name = None
        self.parameters = None
        self.closed = False

    def callfunc(self, function_name, _return_type, parameters):
        self.function_name = function_name
        self.parameters = parameters
        return self.result

    def close(self):
        self.closed = True


class Connection:
    def __init__(self, result):
        self.value = Cursor(result)

    def cursor(self):
        return self.value


@pytest.mark.parametrize(
    ("access_function", "function_name", "parameters"),
    [
        (
            lambda connection: profile_can_edit_audits(connection, "G"),
            "INTERFACE_AUDITORIA_ACESSO_PCK.PAPEL_PODE_EDITAR",
            ["G"],
        ),
        (
            lambda connection: has_active_regular_audit_group_access(
                connection, 1, "t3590", "G"
            ),
            "INTERFACE_AUDITORIA_ACESSO_PCK.PODE_ACESSAR_AUDITORIA",
            [1, "t3590", "G"],
        ),
        (
            lambda connection: has_active_second_consultation_group_access(
                connection, 1, "t3590", "G"
            ),
            "INTERFACE_AUDITORIA_ACESSO_PCK.PODE_ACESSAR_SEGUNDA_CONSULTA",
            [1, "t3590", "G"],
        ),
        (
            lambda connection: is_second_consultation_group_auditor(
                connection, 5848, 203, "t3590"
            ),
            "INTERFACE_AUDITORIA_ACESSO_PCK.AUDITOR_ATIVO_GRUPO_SEG_CONSULTA",
            [5848, 203, "t3590"],
        ),
    ],
)
def test_access_adapters_call_the_oracle_function_and_close_cursor(
    access_function, function_name, parameters
):
    connection = Connection(" S ")

    assert access_function(connection) is True
    assert connection.value.function_name == function_name
    assert connection.value.parameters == parameters
    assert connection.value.closed is True


@pytest.mark.parametrize("oracle_result", ["N", None, ""])
def test_access_adapters_deny_results_other_than_yes(oracle_result):
    connection = Connection(oracle_result)

    assert profile_can_edit_audits(connection, "V") is False
    assert connection.value.closed is True


def test_second_consultation_edit_code_normalizes_finalized_flag_and_result():
    connection = Connection(" editable ")

    result = get_second_consultation_edit_code(
        connection,
        5848,
        203,
        "t3590",
        "G",
        "S",
        "A",
        True,
        "MOTIVO",
    )

    assert result == "EDITABLE"
    assert connection.value.function_name == (
        "INTERFACE_AUDITORIA_ACESSO_PCK.VALIDAR_EDICAO_SEG_CONSULTA"
    )
    assert connection.value.parameters == [
        5848,
        203,
        "t3590",
        "G",
        "S",
        "A",
        "S",
        "MOTIVO",
    ]
    assert connection.value.closed is True


def test_second_consultation_edit_code_uses_not_finalized_when_value_is_not_yes():
    connection = Connection(None)

    result = get_second_consultation_edit_code(
        connection, 5848, None, "t3590", None, None, None, "N", None
    )

    assert result == "NOT_FOUND"
    assert connection.value.parameters[6] == "N"
    assert connection.value.closed is True
