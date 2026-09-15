import pytest

from app.services.audit_editability import (
    AUDIT_EDITABILITY_SQL,
    AuditFinalizedError,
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
        "readOnly": True,
    }
    assert connection.cursor_instance.parameters == {"audit_number": 9812}
    assert "pls_analise_conta_temp" in AUDIT_EDITABILITY_SQL


def test_active_audit_can_be_edited():
    connection = FakeConnection(("Em auditoria",))

    ensure_audit_editable(connection, 9812)


def test_editing_finalized_audit_is_rejected():
    with pytest.raises(AuditFinalizedError, match="não pode ser editada"):
        ensure_audit_editable(FakeConnection(("Auditoria técnica finalizada", "AUDITORIA_TECNICA_FINALIZADA")), 9812)


def test_editing_before_technical_audit_is_rejected():
    with pytest.raises(AuditFinalizedError, match="ainda será revisada"):
        ensure_audit_editable(
            FakeConnection(("Em etapa anterior à auditoria técnica", "ETAPA_ANTERIOR_AUDITORIA_TECNICA")),
            9812,
        )


def test_editing_audit_released_for_closing_is_rejected():
    with pytest.raises(AuditFinalizedError, match="liberada para fechamento"):
        ensure_audit_editable(FakeConnection(("Liberado para fechamento", "L")), 9812)
