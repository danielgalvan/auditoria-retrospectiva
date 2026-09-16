import pytest

from app.services.audit_editability import (
    AUDIT_EDITABILITY_SQL,
    AuditReadOnlyError,
    ensure_audit_editable,
    get_audit_editability,
)


class FakeCursor:
    def __init__(self, row):
        self.row = row
        self.closed = False

    def execute(self, sql, parameters):
        self.sql = sql
        self.parameters = parameters

    def fetchone(self):
        return self.row

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, row):
        self.cursor_instance = FakeCursor(row)

    def cursor(self):
        return self.cursor_instance


def test_finalized_audit_is_read_only():
    connection = FakeConnection(("Atendimento encerrado", "T"))

    assert get_audit_editability(connection, 9812) == {
        "status": "Atendimento encerrado",
        "statusCode": "T",
        "responsibleGroup": None,
        "auditGroupSequence": None,
        "responsibleUsername": "",
        "finalizedGroupSequence": None,
        "finalizedGroupNumber": None,
        "readOnly": True,
        "reasonCode": "",
        "message": "",
        "requiresStartConfirmation": False,
    }
    assert connection.cursor_instance.parameters == {
        "audit_number": 9812,
        "username": "",
    }
    assert "pls_analise_conta_temp" in AUDIT_EDITABILITY_SQL


def test_active_audit_can_be_edited():
    connection = FakeConnection(("Em auditoria",))

    ensure_audit_editable(connection, 9812)


def test_editing_finalized_audit_is_rejected():
    with pytest.raises(AuditReadOnlyError, match="não pode ser editada"):
        ensure_audit_editable(FakeConnection(("Auditoria técnica finalizada", "AUDITORIA_TECNICA_FINALIZADA")), 9812)


def test_editing_before_technical_audit_is_rejected():
    with pytest.raises(AuditReadOnlyError, match="ainda será revisada"):
        ensure_audit_editable(
            FakeConnection(("Em etapa anterior à auditoria técnica", "ETAPA_ANTERIOR_AUDITORIA_TECNICA")),
            9812,
        )


def test_editing_audit_released_for_closing_is_rejected():
    with pytest.raises(AuditReadOnlyError, match="liberada para fechamento"):
        ensure_audit_editable(FakeConnection(("Liberado para fechamento", "L")), 9812)


def test_user_outside_responsible_group_cannot_edit_active_audit():
    connection = FakeConnection(("Em auditoria", "A", 15, 8772, "t9999", None, None, "N"))

    editability = get_audit_editability(connection, 9812, "t3590")

    assert editability["readOnly"] is True
    assert editability["reasonCode"] == "USER_NOT_IN_RESPONSIBLE_GROUP"
    assert editability["message"] == (
        "Você não pertence ao grupo responsável por esta análise e não pode editá-la."
    )


def test_group_member_who_is_not_responsible_cannot_edit_active_audit():
    with pytest.raises(AuditReadOnlyError, match="não é o responsável"):
        ensure_audit_editable(
            FakeConnection(("Em auditoria", "A", 15, 8772, "t9999", None, None, "S")),
            9812,
            "t3590",
        )


def test_user_outside_responsible_group_cannot_assume_or_edit_audit_waiting_for_auditor():
    with pytest.raises(
        AuditReadOnlyError, match="não poderá assumi-la ou editá-la"
    ):
        ensure_audit_editable(
            FakeConnection(("Aguardando auditoria", "P", 15, 8772, "", None, None, "N")),
            9812,
            "t3590",
        )


def test_group_member_must_confirm_starting_audit_waiting_for_auditor():
    editability = get_audit_editability(
        FakeConnection(("Aguardando auditoria", "P", 15, 8772, "", None, None, "S")),
        9812,
        "t3590",
    )

    assert editability["readOnly"] is False
    assert editability["requiresStartConfirmation"] is True


def test_group_member_must_confirm_assuming_active_audit_without_responsible_user():
    editability = get_audit_editability(
        FakeConnection(("Em auditoria", "A", 61, 8772, "", None, None, "S")),
        9855,
        "t3590",
    )

    assert editability["readOnly"] is False
    assert editability["requiresStartConfirmation"] is True


def test_declining_start_keeps_audit_waiting_for_auditor_read_only():
    with pytest.raises(AuditReadOnlyError, match="análise não foi iniciada"):
        ensure_audit_editable(
            FakeConnection(("Aguardando auditoria", "P", 15, 8772, "", None, None, "S")),
            9812,
            "t3590",
            "declined",
        )


def test_responsible_group_member_can_edit_active_audit():
    ensure_audit_editable(
        FakeConnection(("Em auditoria", "A", 15, 8772, "t3590", None, None, "S")),
        9812,
        "t3590",
    )


def test_editability_exposes_finalization_made_by_current_user():
    editability = get_audit_editability(
        FakeConnection(("Auditoria técnica finalizada", "AUDITORIA_TECNICA_FINALIZADA", None, None, "", 8772, 61, "N")),
        9855,
        "t3590",
    )

    assert editability["finalizedGroupSequence"] == 8772
    assert editability["finalizedGroupNumber"] == 61
