from app.services.audit.occurrences.audit_occurrence_queries import (
    get_audit_item_history,
    get_audit_occurrence_observation,
    get_audit_occurrences,
)
from .fakes import FakeConnection, FakeCursor


def test_get_item_history_queries_each_supported_item_reference():
    references = [
        ("nr_seq_conta_proc", 62442, [1726, 62442, None, None]),
        ("nr_seq_conta_mat", 71003, [1726, None, 71003, None]),
        ("nr_seq_proc_partic", 990, [1726, None, None, 990]),
    ]

    for parameter, sequence, where_clause in references:
        cursor = FakeCursor(
            [("Liberar glosa", "28/10/2026 13:34", "t3590", "Auditoria clínica", "Decisão registrada", 603280, "Decisão registrada com justificativa.", "Procedimento")]
        )
        result = get_audit_item_history(
            FakeConnection(cursor), 1726, **{parameter: sequence}
        )

        assert cursor.procedure == "INTERFACE_AUDITORIA_OCORRENCIAS_PCK.OBTER_HISTORICO_ITEM"
        assert cursor.parameters[:4] == where_clause
        assert cursor.parameters[-1].value is cursor
        assert result[0]["historyType"] == "Liberar glosa"
        assert result[0]["sequence"] == "603280"
        assert cursor.closed is True


def test_get_occurrences_maps_status_and_item_context():
    cursor = FakeCursor([(81, "A", "Pendente de análise", "Guia inválida", "Glosa", "1401")])

    result = get_audit_occurrences(FakeConnection(cursor), 1726, 1992)

    assert result == [
        {
            "id": "81",
            "active": True,
            "status": "Pendente de análise",
            "description": "Guia inválida",
            "type": "Glosa",
            "code": "1401",
            "procedureAccountId": None,
            "materialAccountId": None,
            "procedureParticipantId": None,
        }
    ]
    assert cursor.procedure.endswith("OBTER_OCORRENCIAS")
    assert cursor.closed is True


def test_get_occurrence_observation_reads_texts_for_selected_occurrence():
    cursor = FakeCursor([("Observação da glosa", "Documento do cliente")])

    result = get_audit_occurrence_observation(FakeConnection(cursor), 1726, 1992, 58914)

    assert result == {
        "observation": "Observação da glosa",
        "clientDocumentation": "Documento do cliente",
    }
    assert cursor.parameters[:3] == [1726, 1992, 58914]
    assert cursor.closed is True


def test_get_occurrence_observation_returns_none_when_sequence_is_not_found():
    cursor = FakeCursor()

    result = get_audit_occurrence_observation(FakeConnection(cursor), 1726, 1992, 58914)

    assert result is None
    assert cursor.closed is True
