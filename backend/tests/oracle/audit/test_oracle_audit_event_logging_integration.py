"""Smoke tests rollback-safe for the Oracle audit event package."""

from datetime import date, timedelta
import json
import os
from uuid import uuid4

import oracledb
import pytest

from app.database.connection import get_connection
from app.services.auth.session.application_environment import get_audit_environment
from app.services.observability.audit_event_queries import query_audit_events


def test_audit_event_package_registers_and_queries_with_rollback():
    connection = get_connection(os.environ["ORACLE_TEST_CONNECTION"])
    cursor = None
    operation_id = str(uuid4())
    details = {"test": "rollback-safe", "component": "audit-events"}
    try:
        cursor = connection.cursor()
        details_clob = cursor.var(oracledb.DB_TYPE_CLOB)
        details_clob.setvalue(0, json.dumps(details))
        sequence_output = cursor.var(int)
        environment = get_audit_environment()

        cursor.callproc(
            "INTERFACE_LOG_EVENTOS_PCK.REGISTRAR_EVENTO",
            [
                operation_id,
                "INTEGRATION",
                "oracle_integration_smoke",
                "SUCCEEDED",
                "codex_test",
                None,
                None,
                environment,
                "BACKEND",
                "TEST",
                operation_id,
                "POST",
                "/integration-tests/audit-events",
                200,
                1.5,
                1,
                None,
                None,
                None,
                details_clob,
                sequence_output,
            ],
        )

        result = query_audit_events(
            connection,
            date_from=date.today() - timedelta(days=1),
            date_to=date.today() + timedelta(days=1),
            username="codex_test",
            profile_code=None,
            establishment=None,
            environment=environment,
            category="INTEGRATION",
            action="oracle_integration_smoke",
            outcome="SUCCEEDED",
            resource_type="TEST",
            resource_id=operation_id,
            operation_id=operation_id,
            offset=0,
            limit=10,
        )

        assert sequence_output.getvalue() is not None
        assert result["total"] == 1
        assert result["items"][0]["operationId"] == operation_id
        assert result["items"][0]["details"] == details
    finally:
        if cursor is not None:
            cursor.close()
        connection.rollback()
        connection.close()


def test_audit_event_retention_rejects_invalid_days_before_deleting():
    connection = get_connection(os.environ["ORACLE_TEST_CONNECTION"])
    cursor = None
    try:
        cursor = connection.cursor()
        deleted_output = cursor.var(int)

        try:
            cursor.callproc(
                "INTERFACE_LOG_EVENTOS_PCK.EXPURGAR_EVENTOS",
                [0, 30, 10, 100, deleted_output],
            )
        except oracledb.DatabaseError as error:
            assert "ORA-20021" in str(error)
        else:
            raise AssertionError("A package deve rejeitar a retenção menor que um dia.")
    finally:
        if cursor is not None:
            cursor.close()
        connection.rollback()
        connection.close()


def test_audit_event_retention_accepts_a_safe_window_without_deleting_existing_data():
    connection = get_connection(os.environ["ORACLE_TEST_CONNECTION"])
    cursor = None
    retention_days = 100_000
    try:
        cursor = connection.cursor()
        cursor.execute(
            """
            SELECT COUNT(*)
              FROM interface_log_evento
             WHERE dt_ocorrencia < SYSTIMESTAMP - NUMTODSINTERVAL(:days, 'DAY')
            """,
            days=retention_days,
        )
        old_event_count = int(cursor.fetchone()[0])
        if old_event_count:
            pytest.skip("Existem eventos mais antigos que a janela segura; expurgo não executado.")

        deleted_output = cursor.var(int)
        cursor.callproc(
            "INTERFACE_LOG_EVENTOS_PCK.EXPURGAR_EVENTOS",
            [retention_days, retention_days, retention_days, 100, deleted_output],
        )

        assert int(deleted_output.getvalue() or 0) == 0
    finally:
        if cursor is not None:
            cursor.close()
        connection.rollback()
        connection.close()
