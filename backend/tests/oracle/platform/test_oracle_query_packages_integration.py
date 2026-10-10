"""Integração Oracle das consultas redistribuídas por domínio."""

import os
from uuid import uuid4

from app.database.connection import get_connection
from app.services.attachments.metadata.account_attachments_data import get_account_attachments
from app.services.audit.context.audit_group_details import get_audit_group_details
from app.services.messages.audit.audit_message_auditor_types import get_audit_message_auditor_types
from app.services.messages.audit.audit_message_auditors import search_audit_message_auditors
from app.services.messages.audit.audit_message_council_ufs import get_audit_message_council_ufs
from app.services.interchange.catalogs.interchange_procedure_origins import (
    get_interchange_procedure_origins,
)
from app.services.interchange.catalogs.interchange_procedures import search_interchange_procedures
from app.services.interchange.reports.interchange_report_account_data import (
    get_interchange_report_account_data,
)
from app.services.observability.performance_metrics import get_endpoint_metrics_summary
from tests.oracle_helpers import _number


def _connection():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    connection.autocommit = False
    return connection


def test_account_attachments_are_scoped_to_analysis_and_ordered_by_account():
    audit_number = _number("ORACLE_TEST_AUDIT")
    connection = _connection()
    try:
        attachments = get_account_attachments(connection, audit_number)
        assert isinstance(attachments, list)
        assert all(
            {"sequence", "accountNumber", "fileName", "hasFile", "attachedAt"}
            <= attachment.keys()
            for attachment in attachments
        )

        account_numbers = [int(item["accountNumber"]) for item in attachments]
        assert account_numbers == sorted(account_numbers)

        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT COUNT(*)
                  FROM pls_conta_anexo anexo
                  JOIN pls_conta conta
                    ON conta.nr_sequencia = anexo.nr_seq_conta
                 WHERE conta.nr_seq_analise = :audit_number
                """,
                audit_number=audit_number,
            )
            expected_count = int(cursor.fetchone()[0])

        assert len(attachments) == expected_count
    finally:
        connection.rollback()
        connection.close()


def test_audit_group_details_package_returns_the_expected_shape():
    audit_number = _number("ORACLE_TEST_AUDIT")
    connection = _connection()
    try:
        details = get_audit_group_details(connection, audit_number)
        assert isinstance(details, list)
        assert all(
            {
                "sequence",
                "orderSequence",
                "groupSequence",
                "groupName",
                "analysisTime",
                "auditorTime",
            }
            <= detail.keys()
            for detail in details
        )
    finally:
        connection.rollback()
        connection.close()


def test_interchange_procedure_origin_and_search_packages_return_catalogs():
    connection = _connection()
    try:
        origins = get_interchange_procedure_origins(connection)
        assert origins
        assert all({"value", "label"} <= origin.keys() for origin in origins)

        results = [
            search_interchange_procedures(connection, origin["value"], "")
            for origin in origins
        ]
        assert all(len(items) <= 20 for items in results)
        assert all(
            {"code", "description"} <= item.keys()
            for items in results
            for item in items
        )
        assert any(results)
    finally:
        connection.rollback()
        connection.close()


def test_interchange_report_account_and_procedure_queries_use_test_account():
    audit_number = _number("ORACLE_TEST_AUDIT")
    account_number = _number("ORACLE_TEST_ACCOUNT")
    connection = _connection()
    try:
        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT MAX(nr_id_transacao)
                  FROM w_pls_analise_item
                 WHERE nr_seq_analise = :audit_number
                   AND nr_seq_conta = :account_number
                """,
                audit_number=audit_number,
                account_number=account_number,
            )
            transaction_id = cursor.fetchone()[0]

        report_data = get_interchange_report_account_data(
            connection, audit_number, account_number, transaction_id
        )
        assert report_data is not None
        assert {
            "partialAccount",
            "periodStart",
            "periodEnd",
            "patientName",
            "requirementNumber",
            "beneficiaryCode",
            "patientAge",
            "admissionAt",
            "dischargeAt",
            "procedures",
        } <= report_data.keys()
        assert isinstance(report_data["procedures"], list)
    finally:
        connection.rollback()
        connection.close()


def test_internal_message_catalog_queries_run_in_oracle():
    connection = _connection()
    try:
        auditors = search_audit_message_auditors(connection, "%")
        auditor_types = get_audit_message_auditor_types(connection)
        council_ufs = get_audit_message_council_ufs(connection)

        assert len(auditors) <= 15
        assert all(
            {"value", "label", "councilNumber", "councilUf"} <= auditor.keys()
            for auditor in auditors
        )
        assert all({"value", "label"} <= item.keys() for item in auditor_types)
        assert all({"value", "label"} <= item.keys() for item in council_ufs)
        assert auditor_types
        assert council_ufs
    finally:
        connection.rollback()
        connection.close()


def test_endpoint_metrics_package_registers_and_summarizes_with_rollback():
    connection = _connection()
    operation_id = str(uuid4())
    endpoint = f"/oracle-integration/{operation_id}"
    try:
        with connection.cursor() as cursor:
            cursor.callproc(
                "INTERFACE_METRICA_ENDPOINT_PCK.REGISTRAR",
                [operation_id, endpoint, "GET", "S", 12.5, 2, None],
            )
            cursor.callproc(
                "INTERFACE_METRICA_ENDPOINT_PCK.REGISTRAR",
                [operation_id, endpoint, "GET", "E", 30.0, None, "oracle test"],
            )

        summary = get_endpoint_metrics_summary(connection, 1, endpoint)
        assert len(summary) == 1
        item = summary[0]
        assert item["ds_endpoint"] == endpoint
        assert item["ie_metodo"] == "GET"
        assert int(item["request_count"]) == 2
        assert float(item["average_duration_ms"]) == 21.25
        assert float(item["p95_duration_ms"]) == 29.13
        assert float(item["p99_duration_ms"]) == 29.83
        assert int(item["error_count"]) == 1
    finally:
        connection.rollback()
        connection.close()
