"""Integração Oracle para configuração global da interface, com rollback."""

import os

import oracledb

from app.database.connection import get_connection


def _read_configuration(cursor):
    result = cursor.var(oracledb.CURSOR)
    cursor.callproc("INTERFACE_CONFIGURACAO_PCK.OBTER", [result])
    result_cursor = result.getvalue()
    try:
        return result_cursor.fetchone()
    finally:
        result_cursor.close()


def _read_configurations(cursor):
    result = cursor.var(oracledb.CURSOR)
    cursor.callproc("INTERFACE_CONFIGURACAO_PCK.OBTER", [result])
    result_cursor = result.getvalue()
    try:
        return dict(result_cursor.fetchall())
    finally:
        result_cursor.close()


def test_interface_configuration_package_defaults_and_saves_are_rollback_safe():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    cursor = connection.cursor()
    username = os.getenv("ORACLE_TEST_USER", "T3590")
    configuration_code = "MOSTRAR_VALORES_AUDITORIA"

    try:
        cursor.execute(
            "DELETE FROM interface_configuracao WHERE cd_configuracao = :code",
            {"code": configuration_code},
        )

        default_row = _read_configuration(cursor)
        assert default_row == (configuration_code, "S")

        cursor.callproc(
            "INTERFACE_CONFIGURACAO_PCK.SALVAR",
            [configuration_code, "N", username],
        )
        assert _read_configuration(cursor) == (configuration_code, "N")

        cursor.callproc(
            "INTERFACE_CONFIGURACAO_PCK.SALVAR",
            [configuration_code, "S", username],
        )
        assert _read_configuration(cursor) == (configuration_code, "S")

        cursor.execute(
            """
            SELECT vl_configuracao, nm_usuario_atualizacao
              FROM interface_configuracao
             WHERE cd_configuracao = :code
            """,
            {"code": configuration_code},
        )
        assert cursor.fetchone() == ("S", username.strip().upper())
    finally:
        try:
            connection.rollback()
        finally:
            cursor.close()
            connection.close()


def test_interface_configuration_package_quantity_mode_is_rollback_safe():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    cursor = connection.cursor()
    username = os.getenv("ORACLE_TEST_USER", "T3590")
    configuration_code = "QUANTIDADE_GLOSA_INFORMADA"

    try:
        cursor.execute(
            "DELETE FROM interface_configuracao WHERE cd_configuracao = :code",
            {"code": configuration_code},
        )
        assert _read_configurations(cursor)[configuration_code] == "GLOSADA"

        cursor.callproc(
            "INTERFACE_CONFIGURACAO_PCK.SALVAR",
            [configuration_code, "LIBERADA", username],
        )
        assert _read_configurations(cursor)[configuration_code] == "LIBERADA"

        cursor.callproc(
            "INTERFACE_CONFIGURACAO_PCK.SALVAR",
            [configuration_code, "GLOSADA", username],
        )
        assert _read_configurations(cursor)[configuration_code] == "GLOSADA"
    finally:
        try:
            connection.rollback()
        finally:
            cursor.close()
            connection.close()
