from decimal import Decimal

import pytest

from app.services.audit.context.advance_audit_decisions import (
    save_advance_audit_item_decision,
    undo_advance_audit_item_decision,
)


class FakeCursor:
    def __init__(self, row=None):
        self.row = row
        self.calls = []
        self.executions = []
        self.closed = False

    def execute(self, sql, **parameters):
        self.executions.append((sql, parameters))

    def fetchone(self):
        return self.row

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, *cursors):
        self.cursors = list(cursors)

    def cursor(self):
        return self.cursors.pop(0)


def test_saves_authorization_for_procedure_and_replaces_existing_decision():
    validation = FakeCursor(("1", None, "2026-10-01", 5))
    command = FakeCursor()
    connection = FakeConnection(validation, command)

    save_advance_audit_item_decision(
        connection,
        beneficiary_id=2708746,
        guide_sequence=291,
        item_sequence=45,
        item_type="PROCEDIMENTO",
        authorized_quantity=Decimal("3"),
        notes="Revisado pela auditoria",
        username="t3590",
    )

    assert "pls_guia_plano_proc" in validation.executions[0][0]
    assert validation.executions[0][1] == {
        "item_sequence": 45,
        "guide_sequence": 291,
        "beneficiary_id": 2708746,
    }
    assert [call[0] for call in command.calls] == [
        "PLS_DESFAZER_AUDITORIA_ITEM",
        "PLS_ALTERAR_QT_AUTORIZADA",
        "PLS_GUIA_ITEM_LIB_AUDITORIA",
    ]
    assert command.calls[0][1] == [45, 1, "t3590"]
    assert command.calls[1][1] == [45, Decimal("3"), "P", "t3590"]
    assert command.calls[2][1] == [45, 1, None, "Revisado pela auditoria", "P", "t3590"]
    assert validation.closed and command.closed


def test_saves_zero_authorization_for_material_without_quantity_update():
    validation = FakeCursor(("2", None, None, 4))
    command = FakeCursor()

    save_advance_audit_item_decision(
        FakeConnection(validation, command),
        beneficiary_id=101,
        guide_sequence=292,
        item_sequence=88,
        item_type="MATERIAL",
        authorized_quantity=Decimal("0"),
        notes="Sem cobertura contratual",
        username="t3590",
    )

    assert "pls_guia_plano_mat" in validation.executions[0][0]
    assert [call[0] for call in command.calls] == ["PLS_GUIA_ITEM_LIB_AUDITORIA"]
    assert command.calls[0][1] == [
        88,
        2,
        None,
        "Sem cobertura contratual",
        "M",
        "t3590",
    ]
    assert validation.closed and command.closed


@pytest.mark.parametrize(
    ("row", "item_type", "quantity", "notes", "message"),
    [
        (
            ("1", None, None, 5),
            "INVALIDO",
            Decimal("1"),
            "justificativa",
            "Tipo de item",
        ),
        (("1", None, None, 5), "MATERIAL", Decimal("1"), "   ", "justificativa"),
        (None, "MATERIAL", Decimal("1"), "justificativa", "não pertence"),
        (
            ("1", None, None, 0),
            "MATERIAL",
            Decimal("0"),
            "justificativa",
            "quantidade solicitada",
        ),
        (
            ("1", None, None, 2),
            "MATERIAL",
            Decimal("3"),
            "justificativa",
            "não pode exceder",
        ),
        (
            ("1", "2026-10-01", None, 2),
            "MATERIAL",
            Decimal("1"),
            "justificativa",
            "já foi autorizada",
        ),
    ],
)
def test_save_rejects_invalid_item_decisions(row, item_type, quantity, notes, message):
    validation = FakeCursor(row)
    connection = FakeConnection(validation)

    with pytest.raises(ValueError, match=message):
        save_advance_audit_item_decision(
            connection,
            beneficiary_id=101,
            guide_sequence=292,
            item_sequence=88,
            item_type=item_type,
            authorized_quantity=quantity,
            notes=notes,
            username="t3590",
        )

    if item_type == "INVALIDO" or not notes.strip():
        assert not validation.closed
        assert connection.cursors == [validation]
    else:
        assert validation.closed
        assert connection.cursors == []


def test_allows_authorized_guide_when_still_in_analysis():
    validation = FakeCursor(("2", "2026-10-01", None, 2))
    command = FakeCursor()

    save_advance_audit_item_decision(
        FakeConnection(validation, command),
        beneficiary_id=101,
        guide_sequence=292,
        item_sequence=88,
        item_type="MATERIAL",
        authorized_quantity=Decimal("1"),
        notes="Autorização parcial",
        username="t3590",
    )

    assert len(command.calls) == 2


def test_undo_requires_an_existing_decision_and_uses_tasy_item_code():
    validation = FakeCursor(("1", None, "2026-10-01", 1))
    command = FakeCursor()

    undo_advance_audit_item_decision(
        FakeConnection(validation, command),
        beneficiary_id=101,
        guide_sequence=292,
        item_sequence=88,
        item_type="MATERIAL",
        username="t3590",
    )

    assert command.calls == [("PLS_DESFAZER_AUDITORIA_ITEM", [88, 2, "t3590"])]
    assert validation.closed and command.closed


def test_undo_rejects_item_without_decision():
    validation = FakeCursor(("1", None, None, 1))

    with pytest.raises(ValueError, match="não possui uma decisão"):
        undo_advance_audit_item_decision(
            FakeConnection(validation),
            beneficiary_id=101,
            guide_sequence=292,
            item_sequence=88,
            item_type="PROCEDIMENTO",
            username="t3590",
        )

    assert validation.closed
