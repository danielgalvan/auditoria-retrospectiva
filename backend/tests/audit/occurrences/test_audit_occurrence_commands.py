from app.services.audit.occurrences.audit_occurrence_commands import (
    activate_audit_occurrences,
    gloss_audit_occurrence,
    release_audit_occurrence,
    update_audit_occurrence_status,
)
from .fakes import FakeConnection, FakeCursor


def test_activate_occurrences_sends_account_context():
    cursor = FakeCursor()

    activate_audit_occurrences(FakeConnection(cursor), 1726, 1992, 61, "t3590")

    assert cursor.procedure == "INTERFACE_AUDITORIA_GLOSAS_PCK.ATIVAR_OCORRENCIAS"
    assert cursor.parameters == [1726, 1992, 61, None, None, None, None, "t3590"]
    assert cursor.closed is True


def test_activate_occurrences_preserves_parent_procedure_and_participant():
    cursor = FakeCursor()

    activate_audit_occurrences(
        FakeConnection(cursor), 1726, 1992, 61, "t3590", 62442, None, 990
    )

    assert cursor.parameters == [1726, 1992, 61, 62442, None, 990, None, "t3590"]
    assert cursor.closed is True


def test_update_occurrence_status_sends_selected_state():
    cursor = FakeCursor()

    update_audit_occurrence_status(FakeConnection(cursor), 81, False, "t3590", 1726)

    assert cursor.procedure == "INTERFACE_AUDITORIA_GLOSAS_PCK.ALTERAR_SITUACAO_OCORRENCIA"
    assert cursor.parameters == [81, "N", "t3590", 1726]
    assert cursor.closed is True


def test_gloss_occurrence_sends_complete_item_context():
    cursor = FakeCursor()

    gloss_audit_occurrence(
        FakeConnection(cursor), 1726, 1992, 61, 81, 14, "Parecer da auditoria",
        62442, 71003, 990, 1, "t3590",
    )

    assert cursor.procedure == "INTERFACE_AUDITORIA_GLOSAS_PCK.GLOSAR_OCORRENCIA"
    assert cursor.parameters == [
        1726, 1992, 61, 81, 14, "Parecer da auditoria", 62442, 71003, 990, 1, "t3590"
    ]
    assert cursor.closed is True


def test_release_occurrence_returns_the_updated_transaction_id():
    cursor = FakeCursor()

    transaction = release_audit_occurrence(
        FakeConnection(cursor), 1726, 1992, 61, 81, 14, "Liberado após revisão",
        2699, 62442, None, 990, 1, "t3590",
    )

    assert cursor.procedure == "INTERFACE_AUDITORIA_GLOSAS_PCK.LIBERAR_OCORRENCIA"
    assert cursor.parameters[:6] == [1726, 1992, 61, 81, 14, "Liberado após revisão"]
    assert cursor.parameters[6].value == 2702
    assert cursor.parameters[7:] == [62442, None, 990, 1, "t3590"]
    assert transaction == 2702
    assert cursor.closed is True
