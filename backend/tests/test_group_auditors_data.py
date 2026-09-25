from unittest.mock import Mock

import oracledb
import pytest

from app.services.group_auditors_data import (
    disable_group_auditor_role,
    get_groups_by_classification,
    remove_group_auditor_role,
    save_group_auditor_role,
)


def test_get_groups_by_classification_maps_active_group_and_role():
    result_cursor = Mock()
    result_cursor.fetchall.return_value = [
        (31, "Grupo Médico", 12, 2, 55, "M", "Médico", "A", "S"),
        (32, "Grupo sem papel", 12, 2, None, None, None, "I", "N"),
    ]
    output = Mock()
    output.getvalue.return_value = result_cursor
    cursor = Mock()
    cursor.var.return_value = output
    connection = Mock()
    connection.cursor.return_value = cursor

    result = get_groups_by_classification(connection, 12, 2)

    cursor.callproc.assert_called_once_with(
        "INTERFACE_CADASTRO_GRUPO_AUDITOR_PCK.OBTER_GRUPOS", [12, 2, output]
    )
    assert result == [
        {
            "sequence": 31,
            "name": "Grupo Médico",
            "classificationSequence": 12,
            "establishment": 2,
            "configurationSequence": 55,
            "role": "M",
            "roleName": "Médico",
            "configurationStatus": "A",
            "configured": True,
        },
        {
            "sequence": 32,
            "name": "Grupo sem papel",
            "classificationSequence": 12,
            "establishment": 2,
            "configurationSequence": None,
            "role": None,
            "roleName": None,
            "configurationStatus": "I",
            "configured": False,
        },
    ]
    result_cursor.close.assert_called_once()
    cursor.close.assert_called_once()


def test_save_group_role_calls_package_and_commits():
    sequence = Mock()
    sequence.getvalue.return_value = 55
    cursor = Mock()
    cursor.var.return_value = sequence
    connection = Mock()
    connection.cursor.return_value = cursor

    result = save_group_auditor_role(connection, 12, 31, 2, "M", "t3590")

    cursor.callproc.assert_called_once_with(
        "INTERFACE_CADASTRO_GRUPO_AUDITOR_PCK.SALVAR_PAPEL",
        [12, 31, 2, "M", "t3590", sequence],
    )
    assert result == 55
    connection.commit.assert_called_once()
    cursor.close.assert_called_once()


@pytest.mark.parametrize(
    ("oracle_error", "exception", "message"),
    [
        (
            "ORA-20013: Classificação não está habilitada",
            ValueError,
            "classificação não está habilitada",
        ),
        (
            "ORA-20014: Grupo ativo não encontrado",
            LookupError,
            "Grupo ativo não encontrado",
        ),
    ],
)
def test_save_group_role_rolls_back_for_invalid_classification_or_group(
    oracle_error, exception, message
):
    cursor = Mock()
    cursor.callproc.side_effect = oracledb.DatabaseError(oracle_error)
    connection = Mock()
    connection.cursor.return_value = cursor

    with pytest.raises(exception, match=message):
        save_group_auditor_role(connection, 12, 31, 2, "M", "t3590")

    connection.rollback.assert_called_once()
    connection.commit.assert_not_called()


def test_save_group_role_rolls_back_and_reraises_unexpected_oracle_error():
    cursor = Mock()
    cursor.callproc.side_effect = oracledb.DatabaseError("ORA-00942: unexpected")
    connection = Mock()
    connection.cursor.return_value = cursor

    with pytest.raises(oracledb.DatabaseError):
        save_group_auditor_role(connection, 12, 31, 2, "M", "t3590")

    connection.rollback.assert_called_once()
    connection.commit.assert_not_called()


def test_disable_group_role_uses_inactivate_procedure():
    cursor = Mock()
    connection = Mock()
    connection.cursor.return_value = cursor

    disable_group_auditor_role(connection, 12, 31, 2, "t3590")

    cursor.callproc.assert_called_once_with(
        "INTERFACE_CADASTRO_GRUPO_AUDITOR_PCK.INATIVAR_PAPEL",
        [12, 31, 2, "t3590"],
    )
    connection.commit.assert_called_once()


def test_disable_group_role_maps_missing_configuration_and_rolls_back():
    cursor = Mock()
    cursor.callproc.side_effect = oracledb.DatabaseError(
        "ORA-20015: Configuração ativa não encontrada"
    )
    connection = Mock()
    connection.cursor.return_value = cursor

    with pytest.raises(LookupError, match="Configuração ativa do grupo não encontrada"):
        disable_group_auditor_role(connection, 12, 31, 2, "t3590")

    connection.rollback.assert_called_once()
    connection.commit.assert_not_called()


def test_disable_group_role_rolls_back_and_reraises_unexpected_oracle_error():
    cursor = Mock()
    cursor.callproc.side_effect = oracledb.DatabaseError("ORA-00942: unexpected")
    connection = Mock()
    connection.cursor.return_value = cursor

    with pytest.raises(oracledb.DatabaseError):
        disable_group_auditor_role(connection, 12, 31, 2, "t3590")

    connection.rollback.assert_called_once()
    connection.commit.assert_not_called()


def test_delete_group_role_physically_removes_interface_configuration():
    cursor = Mock()
    connection = Mock()
    connection.cursor.return_value = cursor

    remove_group_auditor_role(connection, 12, 31, 2)

    cursor.callproc.assert_called_once_with(
        "INTERFACE_CADASTRO_GRUPO_AUDITOR_PCK.EXCLUIR_PAPEL", [12, 31, 2]
    )
    connection.commit.assert_called_once()


def test_delete_group_role_rolls_back_when_configuration_does_not_exist():
    cursor = Mock()
    cursor.callproc.side_effect = oracledb.DatabaseError(
        "ORA-20016: Configuração do grupo não encontrada"
    )
    connection = Mock()
    connection.cursor.return_value = cursor

    with pytest.raises(LookupError, match="Configuração do grupo não encontrada"):
        remove_group_auditor_role(connection, 12, 31, 2)

    connection.rollback.assert_called_once()
    connection.commit.assert_not_called()


def test_delete_group_role_rolls_back_and_reraises_unexpected_oracle_error():
    cursor = Mock()
    cursor.callproc.side_effect = oracledb.DatabaseError("ORA-00942: unexpected")
    connection = Mock()
    connection.cursor.return_value = cursor

    with pytest.raises(oracledb.DatabaseError):
        remove_group_auditor_role(connection, 12, 31, 2)

    connection.rollback.assert_called_once()
    connection.commit.assert_not_called()
