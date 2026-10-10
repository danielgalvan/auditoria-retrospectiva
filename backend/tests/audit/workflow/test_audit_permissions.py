import pytest
from fastapi import HTTPException

from app.security import audit_permissions
from app.services.audit.workflow.audit_editability import AuditReadOnlyError


def test_read_only_error_becomes_conflict_and_uses_session_start_decision(
    monkeypatch,
):
    connection = object()
    session = {
        "username": "t3590",
        "audit_start_analysis_decisions": {"9812": "declined"},
    }
    received = {}

    def reject_edit(connection_arg, audit_number, username, decision):
        received.update(
            connection=connection_arg,
            audit_number=audit_number,
            username=username,
            decision=decision,
        )
        raise AuditReadOnlyError("A auditoria está disponível somente para consulta.")

    monkeypatch.setattr(audit_permissions, "ensure_audit_editable", reject_edit)

    with pytest.raises(HTTPException) as error:
        audit_permissions.ensure_audit_route_editable(connection, 9812, session)

    assert error.value.status_code == 409
    assert error.value.detail == "A auditoria está disponível somente para consulta."
    assert received == {
        "connection": connection,
        "audit_number": 9812,
        "username": "t3590",
        "decision": "declined",
    }
