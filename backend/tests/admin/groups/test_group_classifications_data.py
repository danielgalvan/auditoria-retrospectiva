from datetime import datetime
from unittest.mock import Mock

import oracledb
import pytest

from app.services.admin.groups.group_classifications_data import (
    delete_group_classification,
    disable_group_classification,
    enable_group_classification,
    get_configured_group_classifications,
    get_group_classification_catalog,
)


def _connection_with_rows(rows):
    result_cursor = Mock()
    result_cursor.fetchall.return_value = rows
    output = Mock()
    output.getvalue.return_value = result_cursor
    cursor = Mock()
    cursor.var.return_value = output
    connection = Mock()
    connection.cursor.return_value = cursor
    return connection, cursor, output, result_cursor


def test_get_classification_catalog_calls_package_and_maps_active_rows():
    connection, cursor, output, result_cursor = _connection_with_rows(
        [
            (12, "Auditoria Técnica", 2, "A", None, "I", "N"),
            (13, "Auditoria Clínica", 2, "A", 92, "A", "S"),
        ]
    )

    result = get_group_classification_catalog(connection, 2)

    cursor.callproc.assert_called_once_with(
        "INTERFACE_CADASTRO_CLASSIF_GRUPO_PCK.OBTER_CATALOGO", [2, output]
    )
    assert result == [
        {
            "classificationSequence": 12,
            "description": "Auditoria Técnica",
            "establishment": 2,
            "active": True,
            "configurationSequence": None,
            "configurationStatus": "I",
            "enabled": False,
        },
        {
            "classificationSequence": 13,
            "description": "Auditoria Clínica",
            "establishment": 2,
            "active": True,
            "configurationSequence": 92,
            "configurationStatus": "A",
            "enabled": True,
        },
    ]
    result_cursor.close.assert_called_once()
    cursor.close.assert_called_once()


def test_get_configured_classifications_maps_dates_and_metadata():
    created_at = datetime(2026, 9, 25, 9, 15)
    updated_at = datetime(2026, 9, 25, 10, 30)
    connection, cursor, output, _ = _connection_with_rows(
        [(91, 12, "Auditoria Técnica", 2, "A", "t3590", created_at, updated_at)]
    )

    result = get_configured_group_classifications(connection, 2)

    cursor.callproc.assert_called_once_with(
        "INTERFACE_CADASTRO_CLASSIF_GRUPO_PCK.OBTER_HABILITADAS", [2, output]
    )
    assert result == [
        {
            "configurationSequence": 91,
            "classificationSequence": 12,
            "description": "Auditoria Técnica",
            "establishment": 2,
            "status": "A",
            "updatedBy": "t3590",
            "createdAt": created_at.isoformat(),
            "updatedAt": updated_at.isoformat(),
        }
    ]


def test_get_configured_classifications_supports_missing_and_string_dates():
    connection, _, _, _ = _connection_with_rows(
        [(92, 13, "Auditoria Clínica", 2, "A", "t3590", None, "2026-09-25")]
    )

    result = get_configured_group_classifications(connection, 2)

    assert result[0]["createdAt"] is None
    assert result[0]["updatedAt"] == "2026-09-25"


def test_enable_classification_commits_and_returns_configuration_sequence():
    sequence = Mock()
    sequence.getvalue.return_value = 91
    cursor = Mock()
    cursor.var.return_value = sequence
    connection = Mock()
    connection.cursor.return_value = cursor

    result = enable_group_classification(connection, 12, 2, "t3590")

    cursor.callproc.assert_called_once_with(
        "INTERFACE_CADASTRO_CLASSIF_GRUPO_PCK.HABILITAR",
        [12, 2, "t3590", sequence],
    )
    assert result == 91
    connection.commit.assert_called_once()
    cursor.close.assert_called_once()


def test_enable_classification_rolls_back_when_core_classification_is_inactive():
    cursor = Mock()
    cursor.callproc.side_effect = oracledb.DatabaseError(
        "ORA-20002: Classificação ativa não encontrada"
    )
    connection = Mock()
    connection.cursor.return_value = cursor

    with pytest.raises(ValueError, match="Classificação ativa não encontrada"):
        enable_group_classification(connection, 12, 2, "t3590")

    connection.rollback.assert_called_once()
    connection.commit.assert_not_called()
    cursor.close.assert_called_once()


def test_enable_classification_rolls_back_and_reraises_unexpected_oracle_error():
    cursor = Mock()
    error = oracledb.DatabaseError("ORA-00942: table or view does not exist")
    cursor.callproc.side_effect = error
    connection = Mock()
    connection.cursor.return_value = cursor

    with pytest.raises(oracledb.DatabaseError):
        enable_group_classification(connection, 12, 2, "t3590")

    connection.rollback.assert_called_once()
    connection.commit.assert_not_called()


def test_disable_classification_calls_inactivate_procedure_and_commits():
    cursor = Mock()
    connection = Mock()
    connection.cursor.return_value = cursor

    disable_group_classification(connection, 12, 2, "t3590")

    cursor.callproc.assert_called_once_with(
        "INTERFACE_CADASTRO_CLASSIF_GRUPO_PCK.INATIVAR", [12, 2, "t3590"]
    )
    connection.commit.assert_called_once()
    cursor.close.assert_called_once()


def test_disable_classification_maps_missing_configuration_and_rolls_back():
    cursor = Mock()
    cursor.callproc.side_effect = oracledb.DatabaseError(
        "ORA-20003: Classificação habilitada não encontrada"
    )
    connection = Mock()
    connection.cursor.return_value = cursor

    with pytest.raises(ValueError, match="Classificação habilitada não encontrada"):
        disable_group_classification(connection, 12, 2, "t3590")

    connection.rollback.assert_called_once()
    connection.commit.assert_not_called()


def test_disable_classification_rolls_back_and_reraises_unexpected_oracle_error():
    cursor = Mock()
    cursor.callproc.side_effect = oracledb.DatabaseError("ORA-00942: unexpected")
    connection = Mock()
    connection.cursor.return_value = cursor

    with pytest.raises(oracledb.DatabaseError):
        disable_group_classification(connection, 12, 2, "t3590")

    connection.rollback.assert_called_once()


def test_delete_classification_returns_deleted_linked_groups_count():
    count = Mock()
    count.getvalue.return_value = 3
    cursor = Mock()
    cursor.var.return_value = count
    connection = Mock()
    connection.cursor.return_value = cursor

    result = delete_group_classification(connection, 12, 2)

    cursor.callproc.assert_called_once_with(
        "INTERFACE_CADASTRO_CLASSIF_GRUPO_PCK.EXCLUIR", [12, 2, count]
    )
    assert result == 3
    connection.commit.assert_called_once()


def test_delete_classification_rolls_back_when_configuration_does_not_exist():
    cursor = Mock()
    cursor.callproc.side_effect = oracledb.DatabaseError(
        "ORA-20004: Classificação configurada não encontrada"
    )
    connection = Mock()
    connection.cursor.return_value = cursor

    with pytest.raises(ValueError, match="Classificação configurada não encontrada"):
        delete_group_classification(connection, 12, 2)

    connection.rollback.assert_called_once()
    connection.commit.assert_not_called()


def test_delete_classification_rolls_back_and_reraises_unexpected_oracle_error():
    cursor = Mock()
    cursor.callproc.side_effect = oracledb.DatabaseError("ORA-00942: unexpected")
    connection = Mock()
    connection.cursor.return_value = cursor

    with pytest.raises(oracledb.DatabaseError):
        delete_group_classification(connection, 12, 2)

    connection.rollback.assert_called_once()
    connection.commit.assert_not_called()
