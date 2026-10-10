"""Integração Oracle para consulta e ativação de itens faturados."""

import os

import oracledb
import pytest

from app.database.connection import get_connection
from tests.oracle_helpers import _number


def test_billing_items_package_cursors_expose_expected_columns():
    """Valida as colunas contratuais dos cursores da package de itens faturados."""
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        audit = _number("ORACLE_TEST_AUDIT")
        transaction = _number("ORACLE_TEST_TRANSACTION")
        expected_columns = {
            "OBTER_CABECALHO": {"DS_TIPO_INTERNACAO", "DS_TIPO_FATURAMENTO"},
            "OBTER_ITENS": {
                "NR_SEQ_ANALISE",
                "NR_ID_TRANSACAO",
                "NR_SEQ_CONTA",
                "NR_LOTE_ANALISE",
                "VL_APRESENTADO_F",
                "QT_ITEM_APRESENTADO_F",
            },
            "OBTER_CONTA_GERAL": {
                "NR_SEQ_ANALISE",
                "NR_ID_TRANSACAO",
                "NR_SEQ_CONTA",
                "QT_OCORRENCIAS",
                "QT_RESUMO_ITEM_COBRADO",
                "QT_RESUMO_ITEM_GLOSADO",
                "QT_RESUMO_ITEM_AUTORIZADO",
            },
        }

        with connection.cursor() as cursor:
            for procedure, required_columns in expected_columns.items():
                result = cursor.var(oracledb.CURSOR)
                cursor.callproc(
                    f"INTERFACE_AUDITORIA_ITENS_PCK.{procedure}",
                    [audit, transaction, result],
                )
                source = result.getvalue()
                try:
                    actual_columns = {
                        column[0].upper() for column in source.description
                    }
                    assert required_columns <= actual_columns, procedure
                finally:
                    source.close()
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
