"""Integração Oracle dos catálogos das mensagens de auditoria."""

import os

from app.database.connection import get_connection
from app.services.messages.audit.audit_message_auditors import (
    search_audit_message_auditors,
)
from app.services.messages.audit.audit_message_auditor_types import (
    get_audit_message_auditor_types,
)
from app.services.messages.audit.audit_message_council_ufs import (
    get_audit_message_council_ufs,
)


def test_audit_message_recipient_catalogs_call_dedicated_package():
    connection = get_connection(os.getenv("ORACLE_TEST_CONNECTION", "OPS_Projetos"))
    try:
        term = os.getenv("ORACLE_TEST_AUDITOR_SEARCH_TERM", "a")

        auditors = search_audit_message_auditors(connection, term)
        auditor_types = get_audit_message_auditor_types(connection)
        council_ufs = get_audit_message_council_ufs(connection)

        assert isinstance(auditors, list)
        assert isinstance(auditor_types, list)
        assert isinstance(council_ufs, list)
        assert all(
            {"value", "label", "councilNumber", "councilUf"} <= auditor.keys()
            for auditor in auditors
        )
        assert all({"value", "label"} <= item.keys() for item in auditor_types)
        assert all({"value", "label"} <= item.keys() for item in council_ufs)
    finally:
        connection.close()
