"""Testes read-only das regras de classificação da Segunda Consulta no Oracle."""

import json
import os

import oracledb
import pytest

from app.database.connection import get_connection


PACKAGE = "INTERFACE_AUD_SEG_CONS_BUSCA_PCK"


def _classify(connection, data, operator=None, days=None, minimum=None, maximum=None):
    with connection.cursor() as cursor:
        payload = cursor.var(oracledb.DB_TYPE_CLOB)
        payload.setvalue(0, json.dumps(data, ensure_ascii=False))
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            f"{PACKAGE}.CLASSIFICAR_GUIAS",
            [payload, operator, days, minimum, maximum, output],
        )
        result_cursor = output.getvalue()
        try:
            return result_cursor.fetchall()
        finally:
            result_cursor.close()


def test_oracle_classifies_multiple_history_intervals_and_counts_each_guide_once():
    connection = get_connection(os.environ["ORACLE_TEST_CONNECTION"])
    payload = {
        "auditorias": [
            {
                "analise": 1,
                "guias": [
                    {
                        "sequencia": 900,
                        "numero": "G-900",
                        "contas": ["100", "101"],
                    },
                    {
                        "sequencia": 901,
                        "numero": "G-901",
                        "contas": ["102"],
                    },
                    {
                        "sequencia": 902,
                        "numero": "G-902",
                        "contas": ["103"],
                    },
                ],
                "intervalos": [
                    {"conta": "100", "dias": 4},
                    {"conta": "101", "dias": 10},
                    {"conta": "102", "dias": 4},
                ],
            }
        ]
    }

    try:
        rows = _classify(connection, payload, "=", 10)
        guides = {int(row[3]): row[6] for row in rows if row[0] == "G"}
        summary = next(row for row in rows if row[0] == "R")

        assert guides == {900: "S", 901: "N", 902: "N"}
        assert (summary[8], summary[9], summary[10]) == (1, 2, 0)
        assert {int(row[3]): row[7] for row in rows if row[0] == "G"} == {
            900: 10,
            901: None,
            902: None,
        }

        without_comparator = _classify(connection, payload)
        assert {int(row[3]) for row in without_comparator if row[0] == "G"} == {
            900,
            901,
            902,
        }
        assert all(row[6] == "S" for row in without_comparator if row[0] == "G")
        assert {int(row[3]): row[7] for row in without_comparator if row[0] == "G"} == {
            900: 4,
            901: 4,
            902: None,
        }
    finally:
        connection.rollback()
        connection.close()


def test_oracle_rejects_an_invalid_interval_comparator():
    connection = get_connection(os.environ["ORACLE_TEST_CONNECTION"])
    try:
        with pytest.raises(oracledb.DatabaseError, match="20501"):
            _classify(connection, {"auditorias": []}, "!", 10)
    finally:
        connection.rollback()
        connection.close()
