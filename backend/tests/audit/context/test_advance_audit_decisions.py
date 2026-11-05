from decimal import Decimal

import oracledb
import pytest

from app.services.audit.context.advance_audit_decisions import (
    save_advance_audit_item_decision,
    undo_advance_audit_item_decision,
)


class FakeCursor:
    def __init__(self, error=None):
        self.error = error
        self.calls = []
        self.closed = False

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))
        if self.error:
            raise self.error

    def var(self, _type):
        return FakeVariable()

    def close(self):
        self.closed = True


class FakeVariable:
    def __init__(self):
        self.value = None

    def setvalue(self, _position, value):
        self.value = value

    def getvalue(self):
        return self.value


class FakeConnection:
    def __init__(self, cursor):
        self.fake_cursor = cursor
        self.rollbacks = 0

    def cursor(self):
        return self.fake_cursor

    def rollback(self):
        self.rollbacks += 1


def test_saves_authorization_through_the_advance_authorizations_package():
    cursor = FakeCursor()
    connection = FakeConnection(cursor)

    save_advance_audit_item_decision(
        connection,
        analysis_number=3702,
        beneficiary_id=2708746,
        guide_sequence=291,
        item_sequence=45,
        item_type="PROCEDIMENTO",
        authorized_quantity=Decimal("3"),
        notes="Revisado pela auditoria",
        glosa_sequences=[12, 14],
        username="t3590",
    )

    procedure, parameters = cursor.calls[0]
    assert procedure == "INTERFACE_AUDITORIA_AUTORIZACOES_PCK.SALVAR_DECISAO_ITEM"
    assert parameters[:7] == [
        3702,
        2708746,
        291,
        45,
        "PROCEDIMENTO",
        Decimal("3"),
        "Revisado pela auditoria",
    ]
    assert parameters[7].getvalue() == "[12,14]"
    assert parameters[8] == "t3590"
    assert connection.rollbacks == 0
    assert cursor.closed


def test_undoes_authorization_through_the_advance_authorizations_package():
    cursor = FakeCursor()

    undo_advance_audit_item_decision(
        FakeConnection(cursor),
        analysis_number=3702,
        beneficiary_id=101,
        guide_sequence=292,
        item_sequence=88,
        item_type="MATERIAL",
        username="t3590",
    )

    assert cursor.calls == [
        (
            "INTERFACE_AUDITORIA_AUTORIZACOES_PCK.DESFAZER_DECISAO_ITEM",
            [3702, 101, 292, 88, "MATERIAL", "t3590"],
        )
    ]
    assert cursor.closed


@pytest.mark.parametrize(
    ("oracle_code", "message"),
    [
        ("ORA-20962", "não está mais disponível"),
        ("ORA-20964", "não pertence a uma guia"),
        ("ORA-20965", "justificativa"),
        ("ORA-20966", "quantidade solicitada"),
        ("ORA-20967", "não pode exceder"),
    ],
)
def test_translates_advance_decision_package_validation_errors(oracle_code, message):
    cursor = FakeCursor(error=oracledb.DatabaseError(oracle_code))
    connection = FakeConnection(cursor)

    with pytest.raises(ValueError, match=message):
        save_advance_audit_item_decision(
            connection,
            analysis_number=3702,
            beneficiary_id=101,
            guide_sequence=292,
            item_sequence=88,
            item_type="MATERIAL",
            authorized_quantity=Decimal("1"),
            notes="Justificativa",
            glosa_sequences=[],
            username="t3590",
        )

    assert connection.rollbacks == 1
    assert cursor.closed


def test_translates_missing_decision_when_undoing():
    cursor = FakeCursor(error=oracledb.DatabaseError("ORA-20963"))

    with pytest.raises(ValueError, match="não possui uma decisão"):
        undo_advance_audit_item_decision(
            FakeConnection(cursor),
            analysis_number=3702,
            beneficiary_id=101,
            guide_sequence=292,
            item_sequence=88,
            item_type="PROCEDIMENTO",
            username="t3590",
        )

    assert cursor.closed
