from datetime import datetime
from io import StringIO

import oracledb
import pytest

from app.services.audit.occurrences.audit_occurrence_queries import (
    get_audit_account_opinions,
    get_audit_item_opinions,
    get_audit_item_history,
    get_advance_audit_billing_context,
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
            [
                (
                    "Liberar glosa",
                    "28/10/2026 13:34",
                    "t3590",
                    "Auditoria clínica",
                    "Decisão registrada",
                    603280,
                    "Decisão registrada com justificativa.",
                    "Procedimento",
                )
            ]
        )
        result = get_audit_item_history(
            FakeConnection(cursor), 1726, **{parameter: sequence}
        )

        assert (
            cursor.procedure
            == "INTERFACE_AUDITORIA_OCORRENCIAS_PCK.OBTER_HISTORICO_ITEM"
        )
        assert cursor.parameters[:4] == where_clause
        assert cursor.parameters[-1].value is cursor
        assert result[0]["historyType"] == "Liberar glosa"
        assert result[0]["sequence"] == "603280"
        assert cursor.closed is True


def test_get_occurrences_maps_status_and_item_context():
    cursor = FakeCursor(
        [(81, "A", "Pendente de análise", "Guia inválida", "Glosa", "1401")]
    )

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


def test_get_advance_audit_billing_context_groups_glosas_for_the_same_item():
    finalized_at = datetime(2026, 11, 5, 14, 30)
    item = [
        "62442",
        "P",
        291,
        45,
        3701,
        "Daniel Galvan",
        finalized_at,
        4,
        2,
        2,
        "Autorizado parcialmente",
        3702,
        "C",
    ]
    cursor = FakeCursor(
        [
            (*item, 101, "1401", "Material não coberto"),
            (*item, 102, "1402", "Divergência técnica"),
        ]
    )

    result = get_advance_audit_billing_context(
        FakeConnection(cursor), 3702, 5546, nr_seq_conta_proc=62442
    )

    assert result == {
        "itemType": "PROCEDIMENTO",
        "accountItemId": "62442",
        "guideSequence": "291",
        "guideItemSequence": "45",
        "sourceAnalysisNumber": "3701",
        "userDisplayName": "Daniel Galvan",
        "finalizedAt": finalized_at.isoformat(),
        "requestedQuantity": 4,
        "authorizedQuantity": 2,
        "deniedQuantity": 2,
        "justification": "Autorizado parcialmente",
        "analysisNumber": "3702",
        "decisionFlow": "C",
        "glosas": [
            {"sequence": "101", "code": "1401", "description": "Material não coberto"},
            {"sequence": "102", "code": "1402", "description": "Divergência técnica"},
        ],
    }
    assert cursor.parameters[:4] == [3702, 5546, 62442, None]
    assert cursor.closed is True


def test_get_advance_audit_billing_context_returns_none_when_there_is_no_decision():
    cursor = FakeCursor()

    assert get_advance_audit_billing_context(FakeConnection(cursor), 3702, 5546) is None
    assert cursor.closed is True


def test_get_item_opinions_reads_clobs_and_preserves_item_reference():
    cursor = FakeCursor(
        [(StringIO("Parecer clínico"), "Enfermagem", None, datetime(2026, 11, 5))]
    )

    result = get_audit_item_opinions(
        FakeConnection(cursor), 3702, nr_seq_proc_partic=901
    )

    assert result == [
        {
            "opinion": "Parecer clínico",
            "group": "Enfermagem",
            "auditor": "",
            "createdAt": datetime(2026, 11, 5),
        }
    ]
    assert cursor.parameters[:4] == [3702, None, None, 901]
    assert cursor.closed is True


def test_get_account_opinions_maps_empty_values():
    cursor = FakeCursor([(None, StringIO("Grupo"), "Ana", None)])

    result = get_audit_account_opinions(FakeConnection(cursor), 3702, 5546)

    assert result == [
        {"opinion": "", "group": "Grupo", "auditor": "Ana", "createdAt": None}
    ]
    assert cursor.parameters[:2] == [3702, 5546]
    assert cursor.closed is True


def test_get_item_history_translates_only_the_expected_oracle_error():
    class ErrorCursor(FakeCursor):
        def callproc(self, procedure, parameters):
            self.procedure = procedure
            self.parameters = parameters
            raise oracledb.DatabaseError("ORA-20950: item inválido")

    cursor = ErrorCursor()
    with pytest.raises(ValueError, match="Informe exatamente um identificador"):
        get_audit_item_history(FakeConnection(cursor), 3702, nr_seq_conta_proc=62442)
    assert cursor.closed is True

    class UnexpectedErrorCursor(ErrorCursor):
        def callproc(self, procedure, parameters):
            self.procedure = procedure
            self.parameters = parameters
            raise oracledb.DatabaseError("ORA-00942: tabela não encontrada")

    cursor = UnexpectedErrorCursor()
    with pytest.raises(oracledb.DatabaseError, match="ORA-00942"):
        get_audit_item_history(FakeConnection(cursor), 3702, nr_seq_conta_proc=62442)
    assert cursor.closed is True
