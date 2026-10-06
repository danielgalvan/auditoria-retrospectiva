"""Integração read-only com a consulta Oracle de anexos da análise."""

import os

from app.database.connection import get_connection
from app.services.audit_attachments_data import get_audit_attachment_path, get_audit_attachments
from tests.oracle_helpers import _number


def test_audit_attachments_package_catalog_and_paths_are_read_only_rollback_safe():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        audit_number = _number("ORACLE_TEST_AUDIT")
        attachments = get_audit_attachments(connection, audit_number)
        assert isinstance(attachments, list)
        assert all(isinstance(item["sequence"], int) for item in attachments)
        assert all("fileName" in item and "hasFile" in item for item in attachments)

        for attachment in attachments:
            if not attachment["hasFile"]:
                continue
            storage_path = get_audit_attachment_path(
                connection, audit_number, attachment["sequence"]
            )
            assert storage_path and storage_path.startswith("tasy-storage://")
            break
    finally:
        connection.rollback()
        connection.close()
