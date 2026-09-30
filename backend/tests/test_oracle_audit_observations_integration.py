"""Integração Oracle das observações da auditoria."""

import os

import oracledb

from app.database.connection import get_connection
from tests.oracle_helpers import _number

def test_observations_package_create_update_delete_is_rollback_safe():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        sequence = cursor.var(oracledb.NUMBER)
        audit = _number("ORACLE_TEST_AUDIT")
        cursor.callproc(
            "INTERFACE_AUDITORIA_OBSERVACOES_PCK.CRIAR_AUDITORIA",
            [
                audit,
                "teste integração",
                os.getenv("ORACLE_TEST_USER", "t3590"),
                sequence,
            ],
        )
        assert sequence.getvalue() is not None
        cursor.callproc(
            "INTERFACE_AUDITORIA_OBSERVACOES_PCK.ALTERAR_AUDITORIA",
            [
                audit,
                sequence.getvalue(),
                "teste integração atualizado",
                os.getenv("ORACLE_TEST_USER", "t3590"),
            ],
        )
        cursor.callproc(
            "INTERFACE_AUDITORIA_OBSERVACOES_PCK.EXCLUIR_AUDITORIA",
            [audit, sequence.getvalue()],
        )
        connection.rollback()
        cursor.close()
    finally:
        connection.close()
