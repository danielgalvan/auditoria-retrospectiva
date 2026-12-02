import pytest
from fastapi import HTTPException, Request

from app.security import audit_permissions, auditor_roles
from app.services.audit.workflow.audit_editability import AuditReadOnlyError


def test_management_access_uses_oracle_catalog_decision(monkeypatch):
    class FakeConnection:
        closed = False

        def close(self):
            self.closed = True

    connection = FakeConnection()
    received = {}

    def get_access(connection_arg, username, profile_code):
        received.update(
            connection=connection_arg,
            username=username,
            profile_code=profile_code,
        )
        return {"canManage": True}

    monkeypatch.setattr(auditor_roles, "get_connection", lambda _name: connection)
    monkeypatch.setattr(auditor_roles, "get_profile_catalog_access", get_access)

    assert auditor_roles.has_management_role(
        {
            "connection": "OPS",
            "username": "t3590",
            "profile_code": 12,
            "profile_role": "E",
        }
    )
    assert received == {
        "connection": connection,
        "username": "t3590",
        "profile_code": 12,
    }
    assert connection.closed


def test_read_only_error_becomes_conflict_and_uses_session_start_decision(
    monkeypatch,
):
    monkeypatch.setattr(
        audit_permissions, "get_active_billing_item_batch", lambda *_args: None
    )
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


def test_visualization_access_mode_blocks_route_edits(monkeypatch):
    monkeypatch.setattr(
        audit_permissions, "get_active_billing_item_batch", lambda *_args: None
    )
    session = {"username": "t3590"}
    monkeypatch.setattr(audit_permissions, "get_audit_access_mode", lambda *_: "V")

    with pytest.raises(HTTPException) as error:
        audit_permissions.ensure_audit_route_editable(object(), 9812, session)

    assert error.value.status_code == 409
    assert error.value.detail == "Esta análise está em modo de visualização."


def test_write_dependency_blocks_visualization_mode(monkeypatch):
    class FakeConnection:
        def close(self):
            self.closed = True

    connection = FakeConnection()
    monkeypatch.setattr(auditor_roles, "get_connection", lambda _name: connection)
    monkeypatch.setattr(auditor_roles, "profile_can_edit_audits", lambda *_: True)
    monkeypatch.setattr(
        auditor_roles, "is_billing_item_batch_running", lambda *_args: False
    )
    monkeypatch.setattr(auditor_roles, "get_audit_access_mode", lambda *_: "V")
    request = Request(
        {
            "type": "http",
            "method": "POST",
            "path": "/audits/9812/items",
            "headers": [],
            "query_string": b"connection=OPS",
            "path_params": {"audit_number": "9812"},
        }
    )

    with pytest.raises(HTTPException) as error:
        auditor_roles.require_audit_edit_access(request, {"profile_role": "E"})

    assert error.value.status_code == 403
    assert error.value.detail == "Esta análise está em modo de visualização."
    assert connection.closed is True


def test_write_dependency_uses_oracle_for_view_role(monkeypatch):
    class FakeConnection:
        def close(self):
            self.closed = True

    connection = FakeConnection()
    monkeypatch.setattr(auditor_roles, "get_connection", lambda _name: connection)
    monkeypatch.setattr(auditor_roles, "profile_can_edit_audits", lambda *_: False)
    request = Request(
        {
            "type": "http",
            "method": "POST",
            "path": "/audits/9812/items",
            "headers": [],
            "query_string": b"connection=OPS",
            "path_params": {"audit_number": "9812"},
        }
    )

    with pytest.raises(HTTPException) as error:
        auditor_roles.require_audit_edit_access(
            request, {"connection": "OPS", "profile_role": "V"}
        )

    assert error.value.status_code == 403
    assert error.value.detail == (
        "O papel Visualização permite apenas consultar auditorias."
    )
    assert connection.closed is True


def test_write_dependency_blocks_an_active_shared_batch_and_closes_connection(
    monkeypatch,
):
    class FakeConnection:
        closed = False

        def close(self):
            self.closed = True

    connection = FakeConnection()
    monkeypatch.setattr(auditor_roles, "get_connection", lambda _name: connection)
    monkeypatch.setattr(auditor_roles, "profile_can_edit_audits", lambda *_: True)
    monkeypatch.setattr(
        auditor_roles, "is_billing_item_batch_running", lambda *_args: True
    )
    request = Request(
        {
            "type": "http",
            "method": "POST",
            "path": "/audits/9812/items",
            "headers": [],
            "query_string": b"connection=OPS",
            "path_params": {"audit_number": "9812"},
        }
    )

    with pytest.raises(HTTPException) as error:
        auditor_roles.require_audit_edit_access(request, {"profile_role": "E"})

    assert error.value.status_code == 409
    assert error.value.detail == (
        "Esta análise está somente para leitura enquanto o lote de itens é processado."
    )
    assert connection.closed is True
