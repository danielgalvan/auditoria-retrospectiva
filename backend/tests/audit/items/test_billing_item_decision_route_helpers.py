from fastapi import HTTPException
import pytest

from app.routers.audit.items import billing_item_decision_route_helpers as helpers


class FakeConnection:
    def __init__(self):
        self.rollbacks = 0

    def rollback(self):
        self.rollbacks += 1


def test_decision_command_checks_editability_and_records_success(monkeypatch):
    connection = FakeConnection()
    session = {"username": "t3590"}
    checks = []
    events = []
    monkeypatch.setattr(
        helpers,
        "ensure_audit_route_editable",
        lambda *args: checks.append(("editable", args)),
    )
    monkeypatch.setattr(
        helpers,
        "get_audit_editability",
        lambda *args: checks.append(("context", args)) or {"responsibleGroup": 62},
    )
    monkeypatch.setattr(
        helpers, "record_audit_event", lambda *args, **kwargs: events.append(kwargs)
    )

    result = helpers.execute_billing_item_decision_command(
        connection,
        connection_name="OPS",
        session=session,
        audit_number=3702,
        action="billing_item_glossed",
        endpoint="/audits/{audit_number}/billing-items/gloss",
        resource_id=36975,
        event_details={"account_number": 5546},
        public_error="Falha pública.",
        context="Falha interna.",
        command=lambda editability: editability["responsibleGroup"],
    )

    assert result == 62
    assert [name for name, _args in checks] == ["editable", "context"]
    assert events[0]["action"] == "billing_item_glossed"
    assert events[0]["details"] == {"audit_number": 3702, "account_number": 5546}
    assert connection.rollbacks == 0


def test_decision_command_preserves_validation_and_rolls_back(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(helpers, "ensure_audit_route_editable", lambda *_: None)
    monkeypatch.setattr(
        helpers,
        "get_audit_editability",
        lambda *_: {"responsibleGroup": 62},
    )

    with pytest.raises(HTTPException) as failure:
        helpers.execute_billing_item_decision_command(
            connection,
            connection_name="OPS",
            session={"username": "t3590"},
            audit_number=3702,
            action="billing_item_glossed",
            endpoint="/audits/{audit_number}/billing-items/gloss",
            resource_id=36975,
            event_details={},
            public_error="Falha pública.",
            context="Falha interna.",
            command=lambda _editability: (_ for _ in ()).throw(
                ValueError("ORA-20852: A etapa médica foi alterada.")
            ),
        )

    assert failure.value.status_code == 422
    assert failure.value.detail == "A etapa médica foi alterada."
    assert connection.rollbacks == 1


def test_decision_command_hides_unexpected_failure(monkeypatch):
    connection = FakeConnection()
    monkeypatch.setattr(helpers, "ensure_audit_route_editable", lambda *_: None)
    monkeypatch.setattr(
        helpers,
        "get_audit_editability",
        lambda *_: {"responsibleGroup": 62},
    )

    with pytest.raises(HTTPException) as failure:
        helpers.execute_billing_item_decision_command(
            connection,
            connection_name="OPS",
            session={"username": "t3590"},
            audit_number=3702,
            action="billing_item_glossed",
            endpoint="/audits/{audit_number}/billing-items/gloss",
            resource_id=36975,
            event_details={},
            public_error="Falha pública.",
            context="Falha interna.",
            command=lambda _editability: (_ for _ in ()).throw(
                RuntimeError("ORA-06512: TASY.PLS_GUIA_PLANO_UPDATE")
            ),
        )

    assert failure.value.status_code == 502
    assert failure.value.detail == "Falha pública."
    assert connection.rollbacks == 1
