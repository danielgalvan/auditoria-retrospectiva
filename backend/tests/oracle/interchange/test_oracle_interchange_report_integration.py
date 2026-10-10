"""Integração Oracle dos dados e da persistência do relatório de intercâmbio."""

import json
import os

import oracledb

from app.database.connection import get_connection
from tests.oracle_helpers import _number


def test_interchange_package_save_round_trip_is_real_and_rollback_safe():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        report_id = cursor.var(oracledb.NUMBER)
        beneficiary_name = f"CODEX ORACLE {os.getpid()}"
        request_number = f"REQ-{os.getpid()}"
        beneficiary_code = f"BEN-{os.getpid()}"
        payload = {
            "nr_seq_conta": _number("ORACLE_TEST_ACCOUNT"),
            "ie_conta_parcial": False,
            "nm_beneficiario": beneficiary_name,
            "nr_requisicao": request_number,
            "cd_beneficiario": beneficiary_code,
            "ds_idade": "45 anos",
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
        saved_report_id = int(report_id.getvalue())
        assert saved_report_id > 0

        header = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_INTERCAMBIO_PCK.OBTER_CABECALHO",
            [_number("ORACLE_TEST_AUDIT"), _number("ORACLE_TEST_ACCOUNT"), header],
        )
        source = header.getvalue()
        try:
            row = source.fetchone()
            assert row is not None
            assert int(row[0]) == saved_report_id
            assert row[1].strip() == "N"
            assert row[4].strip() == beneficiary_name
            assert row[5].strip() == request_number
            assert row[6].strip() == beneficiary_code
            assert row[9].strip() == "45 anos"
        finally:
            source.close()

        connection.rollback()
        cursor.close()
    finally:
        connection.close()
