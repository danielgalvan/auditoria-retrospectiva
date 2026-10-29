import oracledb
import pytest

from app.services.audit.context.advance_audit_occurrences import (
    update_advance_audit_occurrence_status,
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

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.fake_cursor = cursor
        self.rollbacks = 0

    def cursor(self):
        return self.fake_cursor

    def rollback(self):
        self.rollbacks += 1


@pytest.mark.parametrize(
    ("item_type", "occurrence_type", "active", "expected_active"),
    [
        ("PROCEDIMENTO", "G", True, "S"),
        ("MATERIAL", "G", False, "N"),
        ("PROCEDIMENTO", "O", False, "N"),
        ("MATERIAL", "O", True, "S"),
    ],
)
def test_updates_advance_occurrence_through_authorizations_package(
    item_type, occurrence_type, active, expected_active
):
    cursor = FakeCursor()

    update_advance_audit_occurrence_status(
        FakeConnection(cursor),
        beneficiary_id=2708746,
        guide_sequence=291,
        item_sequence=45,
        item_type=item_type,
        occurrence_sequence=1707,
        occurrence_type=occurrence_type,
        active=active,
        group_sequence=62,
        username="t3590",
    )

    assert cursor.calls == [
        (
            "INTERFACE_AUDITORIA_AUTORIZACOES_PCK.ATUALIZAR_STATUS_OCORRENCIA",
            [
                2708746,
                291,
                45,
                item_type,
                1707,
                occurrence_type,
                expected_active,
                62,
                "t3590",
            ],
        )
    ]
    assert cursor.closed


@pytest.mark.parametrize(
    ("oracle_code", "message"),
    [
        ("ORA-20971", "Item ou tipo de ocorrência inválido"),
        ("ORA-20972", "auditoria ativa desta guia"),
        ("ORA-20973", "não aplicou a alteração"),
    ],
)
def test_translates_advance_occurrence_package_errors(oracle_code, message):
    cursor = FakeCursor(error=oracledb.DatabaseError(oracle_code))
    connection = FakeConnection(cursor)

    with pytest.raises(ValueError, match=message):
        update_advance_audit_occurrence_status(
            connection,
            beneficiary_id=1,
            guide_sequence=2,
            item_sequence=3,
            item_type="PROCEDIMENTO",
            occurrence_sequence=4,
            occurrence_type="G",
            active=True,
            group_sequence=5,
            username="t3590",
        )

    assert connection.rollbacks == 1
    assert cursor.closed
