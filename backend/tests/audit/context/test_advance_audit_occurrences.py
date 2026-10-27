import pytest

from app.services.audit.context.advance_audit_occurrences import (
    update_advance_audit_occurrence_status,
)


class FakeCursor:
    def __init__(self, rows):
        self.rows = list(rows)
        self.executions = []
        self.calls = []
        self.closed = False

    def execute(self, sql, **parameters):
        self.executions.append((sql, parameters))

    def fetchone(self):
        return self.rows.pop(0) if self.rows else None

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.fake_cursor = cursor

    def cursor(self):
        return self.fake_cursor


@pytest.mark.parametrize(
    (
        "item_type",
        "occurrence_type",
        "expected_source",
        "expected_origin",
        "active",
        "status",
    ),
    [
        ("PROCEDIMENTO", "G", "nr_seq_guia_proc", "nr_seq_proc_origem", True, "N"),
        ("MATERIAL", "G", "nr_seq_guia_mat", "nr_seq_mat_origem", False, "L"),
        ("PROCEDIMENTO", "O", "nr_seq_proc", "nr_seq_proc_origem", False, "L"),
        ("MATERIAL", "O", "nr_seq_mat", "nr_seq_mat_origem", True, "N"),
    ],
)
def test_updates_status_for_item_occurrence_and_verifies_tasy_result(
    item_type, occurrence_type, expected_source, expected_origin, active, status
):
    cursor = FakeCursor([(671, "P"), (status,)])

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

    assert expected_source in cursor.executions[0][0]
    assert expected_origin in cursor.executions[0][0]
    assert cursor.calls == [
        ("PLS_ATUALIZAR_STATUS_ITEM_AUD", [671, 62, status, "I", "t3590"])
    ]
    assert cursor.executions[1][1] == {
        "audit_item_sequence": 671,
        "occurrence_sequence": 1707,
    }
    assert cursor.closed


@pytest.mark.parametrize(
    ("item_type", "occurrence_type"),
    [("INVALIDO", "G"), ("MATERIAL", "X")],
)
def test_rejects_unknown_item_or_occurrence_types(item_type, occurrence_type):
    with pytest.raises(ValueError, match="Item ou tipo de ocorrência inválido"):
        update_advance_audit_occurrence_status(
            FakeConnection(FakeCursor([])),
            beneficiary_id=1,
            guide_sequence=2,
            item_sequence=3,
            item_type=item_type,
            occurrence_sequence=4,
            occurrence_type=occurrence_type,
            active=True,
            group_sequence=5,
            username="t3590",
        )


def test_rejects_occurrence_missing_from_active_audit():
    cursor = FakeCursor([])

    with pytest.raises(ValueError, match="auditoria ativa desta guia"):
        update_advance_audit_occurrence_status(
            FakeConnection(cursor),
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

    assert cursor.closed


def test_rejects_status_that_tasy_did_not_apply():
    cursor = FakeCursor([(671, "P"), ("L",)])

    with pytest.raises(ValueError, match="não aplicou a alteração"):
        update_advance_audit_occurrence_status(
            FakeConnection(cursor),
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

    assert cursor.closed
