"""Integração Oracle dos dados e da persistência do relatório de intercâmbio."""

import json
import os

import oracledb

from app.database.connection import get_connection
from tests.oracle_helpers import _number

def test_interchange_package_reads_a_real_report_context():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_INTERCAMBIO_PCK.OBTER_CABECALHO",
            [_number("ORACLE_TEST_AUDIT"), _number("ORACLE_TEST_ACCOUNT"), result],
        )
        source = result.getvalue()
        assert source.description
        source.close()
        cursor.close()
    finally:
        connection.close()

def test_interchange_package_save_round_trip_is_real_and_rollback_safe():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        report_id = cursor.var(oracledb.NUMBER)
        payload = {
            "nr_seq_conta": _number("ORACLE_TEST_ACCOUNT"),
            "ie_conta_parcial": False,
            "nm_beneficiario": "",
            "nr_requisicao": "",
            "cd_beneficiario": "",
            "ds_idade": "",
            "dt_periodo_inicio": None,
            "dt_periodo_fim": None,
            "dt_internacao": None,
            "dt_alta": None,
            "procedures": [],
            "details": {},
        }
        cursor.callproc(
            "INTERFACE_INTERCAMBIO_PCK.SALVAR_RELATORIO",
            [
                _number("ORACLE_TEST_AUDIT"),
                json.dumps(payload),
                os.getenv("ORACLE_TEST_USER", "t3590"),
                report_id,
            ],
        )
        assert report_id.getvalue() is not None
        connection.rollback()
        cursor.close()
    finally:
        connection.close()
