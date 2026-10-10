"""Integração Oracle da manutenção de posições CID."""

import os

import oracledb
import pytest

from app.database.connection import get_connection
from tests.oracle_helpers import _number

def test_cid_package_saves_reads_and_deletes_positions_rollback_safe():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        cursor = connection.cursor()
        audit = _number("ORACLE_TEST_AUDIT")
        cleared = cursor.var(oracledb.DB_TYPE_VARCHAR)
        cursor.callproc("INTERFACE_AUDITORIA_CID_PCK.EXCLUIR", [audit, cleared])
        assert cleared.getvalue() == "OK"

        result = cursor.var(oracledb.DB_TYPE_VARCHAR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.SALVAR_POSICAO",
            [audit, 1, "M17", os.getenv("ORACLE_TEST_USER", "t3590"), result],
        )
        assert result.getvalue() == "M17"

        result = cursor.var(oracledb.DB_TYPE_VARCHAR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.SALVAR_POSICAO",
            [audit, 2, "Z479", os.getenv("ORACLE_TEST_USER", "t3590"), result],
        )
        assert result.getvalue() == "Z479"

        result = cursor.var(oracledb.DB_TYPE_VARCHAR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.SALVAR_POSICAO",
            [audit, 3, "M16", os.getenv("ORACLE_TEST_USER", "t3590"), result],
        )
        assert result.getvalue() == "M16"

        ref_cursor = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.OBTER_AUDITADOS", [audit, ref_cursor]
        )
        rows_cursor = ref_cursor.getvalue()
        try:
            rows = rows_cursor.fetchall()
        finally:
            rows_cursor.close()
        assert [(int(position), code) for position, code, _ in rows] == [
            (1, "M17"),
            (2, "Z479"),
            (3, "M16"),
        ]

        refused_delete = cursor.var(oracledb.DB_TYPE_VARCHAR)
        with pytest.raises(oracledb.DatabaseError) as error:
            cursor.callproc(
                "INTERFACE_AUDITORIA_CID_PCK.EXCLUIR_POSICAO",
                [audit, 1, refused_delete],
            )
        assert error.value.args[0].code == 20002

        deleted_position = cursor.var(oracledb.DB_TYPE_VARCHAR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.EXCLUIR_POSICAO",
            [audit, 2, deleted_position],
        )
        assert deleted_position.getvalue() == "OK"

        ref_cursor = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.OBTER_AUDITADOS", [audit, ref_cursor]
        )
        rows_cursor = ref_cursor.getvalue()
        try:
            remaining_rows = rows_cursor.fetchall()
        finally:
            rows_cursor.close()
        assert [(int(position), code) for position, code, _ in remaining_rows] == [
            (1, "M17"),
            (2, "M16"),
        ]

        refused_delete = cursor.var(oracledb.DB_TYPE_VARCHAR)
        with pytest.raises(oracledb.DatabaseError) as error:
            cursor.callproc(
                "INTERFACE_AUDITORIA_CID_PCK.EXCLUIR_POSICAO",
                [audit, 1, refused_delete],
            )
        assert error.value.args[0].code == 20002

        deleted_position = cursor.var(oracledb.DB_TYPE_VARCHAR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.EXCLUIR_POSICAO",
            [audit, 2, deleted_position],
        )
        assert deleted_position.getvalue() == "OK"

        ref_cursor = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.OBTER_AUDITADOS", [audit, ref_cursor]
        )
        rows_cursor = ref_cursor.getvalue()
        try:
            final_rows = rows_cursor.fetchall()
        finally:
            rows_cursor.close()
        assert [(int(position), code) for position, code, _ in final_rows] == [
            (1, "M17")
        ]

        deleted_position = cursor.var(oracledb.DB_TYPE_VARCHAR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.EXCLUIR_POSICAO",
            [audit, 1, deleted_position],
        )
        assert deleted_position.getvalue() == "OK"

        ref_cursor = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CID_PCK.OBTER_AUDITADOS", [audit, ref_cursor]
        )
        rows_cursor = ref_cursor.getvalue()
        try:
            final_rows = rows_cursor.fetchall()
        finally:
            rows_cursor.close()
        assert final_rows == []

        deleted = cursor.var(oracledb.DB_TYPE_VARCHAR)
        cursor.callproc("INTERFACE_AUDITORIA_CID_PCK.EXCLUIR", [audit, deleted])
        assert deleted.getvalue() == "OK"
        connection.rollback()
        cursor.close()
    finally:
        connection.close()
