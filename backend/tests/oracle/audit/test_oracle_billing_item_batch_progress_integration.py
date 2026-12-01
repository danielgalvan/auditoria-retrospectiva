"""Smoke tests rollback-safe for the shared Oracle batch state package."""

import json
import os
from uuid import uuid4

import oracledb

from app.database.connection import get_connection


PACKAGE = "INTERFACE_AUDITORIA_LOTE_DECISAO_PCK"


def test_batch_state_package_shares_lock_between_connections_and_cleans_up():
    connection_name = os.environ["ORACLE_TEST_CONNECTION"]
    audit_number = 900_000_000_000 + int(uuid4().hex[:8], 16) % 90_000_000_000
    transaction_id = audit_number - 1
    operation_id = str(uuid4())
    competing_operation_id = str(uuid4())
    first_connection = get_connection(connection_name)
    second_connection = None

    def reserve(connection, identifier):
        with connection.cursor() as cursor:
            details = cursor.var(oracledb.DB_TYPE_CLOB)
            details.setvalue(0, json.dumps({"reasonDescription": "integration"}))
            accepted = cursor.var(str, size=1)
            cursor.callproc(
                f"{PACKAGE}.REGISTRAR",
                [
                    identifier,
                    connection_name,
                    audit_number,
                    transaction_id,
                    "codex_test",
                    "gloss",
                    "selected_items",
                    details,
                    1,
                    accepted,
                ],
            )
            return accepted.getvalue()

    try:
        second_connection = get_connection(connection_name)
        assert reserve(first_connection, operation_id) == "S"
        first_connection.commit()

        assert reserve(second_connection, competing_operation_id) == "N"
        second_connection.commit()

        with second_connection.cursor() as cursor:
            active = cursor.var(oracledb.CURSOR)
            cursor.callproc(
                f"{PACKAGE}.OBTER_ATIVO",
                [connection_name, audit_number, active],
            )
            active_rows = active.getvalue()
            try:
                row = active_rows.fetchone()
                assert row is not None
                assert row[0] == operation_id
                assert row[7] == "queued"
            finally:
                active_rows.close()
        second_connection.rollback()
    finally:
        try:
            with first_connection.cursor() as cursor:
                cursor.callproc(f"{PACKAGE}.DESCARTAR", [operation_id])
                cursor.callproc(f"{PACKAGE}.DESCARTAR", [competing_operation_id])
            first_connection.commit()
        except Exception:
            first_connection.rollback()
        finally:
            first_connection.close()
            if second_connection is not None:
                second_connection.close()


def test_batch_decision_package_rejects_unknown_operation_before_writing():
    connection = get_connection(os.environ["ORACLE_TEST_CONNECTION"])
    try:
        with connection.cursor() as cursor:
            transaction = cursor.var(oracledb.NUMBER)
            transaction.setvalue(0, 1)
            try:
                cursor.callproc(
                    "INTERFACE_AUDITORIA_GLOSAS_PCK.EXECUTAR_DECISAO_LOTE_ITEM",
                    [
                        "invalid_operation",
                        1,
                        transaction,
                        1,
                        None,
                        None,
                        None,
                        None,
                        1,
                        1,
                        1,
                        None,
                        "",
                        None,
                        1,
                        None,
                        "codex_test",
                    ],
                )
            except oracledb.DatabaseError as error:
                assert "ORA-20031" in str(error)
            else:
                raise AssertionError("A package deve rejeitar uma operação inválida.")
    finally:
        connection.rollback()
        connection.close()
