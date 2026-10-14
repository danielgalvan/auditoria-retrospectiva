"""Integração Oracle para o catálogo e persistência dos papéis por usuário."""

import json
import os

import oracledb
import pytest

from app.database.connection import get_connection


def _get_user_role(cursor, username):
    role = cursor.var(str, size=1)
    cursor.callproc(
        "INTERFACE_CADASTRO_USUARIO_AUDITORIA_PCK.OBTER_PAPEL_USUARIO",
        [username, role],
    )
    value = role.getvalue()
    return str(value).strip().upper() if value else None


def test_user_auditor_catalog_and_role_save_are_rollback_safe():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    cursor = connection.cursor()
    result_cursor = None

    try:
        catalog = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_USUARIO_AUDITORIA_PCK.OBTER_CATALOGO",
            [None, catalog],
        )
        result_cursor = catalog.getvalue()
        users = result_cursor.fetchall()
        eligible_user = next((row for row in users if row[4] == "S"), None)
        if eligible_user is None:
            pytest.skip("Não há usuário elegível para validar o cadastro Oracle.")

        username = eligible_user[0]
        original_role = str(eligible_user[2]).strip().upper() if eligible_user[2] else None
        role_to_save = original_role or "M"
        total = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_CADASTRO_USUARIO_AUDITORIA_PCK.SALVAR_PAPEIS",
            [json.dumps([username]), role_to_save, username, total],
        )

        assert int(total.getvalue()) == 1
        assert _get_user_role(cursor, username) == role_to_save

        connection.rollback()
        assert _get_user_role(cursor, username) == original_role
    finally:
        try:
            connection.rollback()
        finally:
            if result_cursor is not None:
                result_cursor.close()
            cursor.close()
            connection.close()
