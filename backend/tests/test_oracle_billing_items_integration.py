"""Integração Oracle para consulta e ativação de itens faturados."""

import os

import oracledb
import pytest

from app.database.connection import get_connection
from tests.oracle_helpers import _number

def test_billing_items_package_cursors_are_real():
    """Valida os cursores reais da package de itens faturados."""
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        audit = _number("ORACLE_TEST_AUDIT")
        transaction = _number("ORACLE_TEST_TRANSACTION")
        for procedure in ("OBTER_CABECALHO", "OBTER_ITENS", "OBTER_CONTA_GERAL"):
            result = cursor.var(oracledb.CURSOR)
            cursor.callproc(
                f"INTERFACE_AUDITORIA_ITENS_PCK.{procedure}",
                [audit, transaction, result],
            )
            source = result.getvalue()
            assert source.description, procedure
            source.close()
        cursor.close()
    finally:
        connection.close()

def test_billing_items_package_activation_is_real_and_rollback_safe():
    """Exercita a ativação somente quando explicitamente habilitada."""
    if os.getenv("RUN_ORACLE_ITEM_ACTIVATION") != "1":
        pytest.skip("RUN_ORACLE_ITEM_ACTIVATION=1 não definido")
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        transaction = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_AUDITORIA_ITENS_PCK.ATIVAR",
            [
                _number("ORACLE_TEST_AUDIT"),
                os.getenv("ORACLE_TEST_USER", "t3590"),
                transaction,
            ],
        )
        assert transaction.getvalue() is not None
        connection.rollback()
        cursor.close()
    finally:
        connection.close()
