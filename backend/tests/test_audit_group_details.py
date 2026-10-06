from datetime import datetime

import pytest

from app.services.audit_group_details import get_audit_group_details


class FakeCursor:
    description = [(name,) for name in (
        "NR_SEQUENCIA", "NR_SEQ_ORDEM", "DT_LIBERACAO", "NR_SEQ_GRUPO", "NM_GRUPO",
        "DS_AUDITOR_ATUAL", "DS_OBSERVACAO", "QT_HORAS_ANALISE", "QT_HORAS_AUDITOR",
        "NM_USUARIO_ENC", "NM_GRUPO_ENC", "DT_ENCAMINHAMENTO",
        "DS_OBS_ENCAMINHAMENTO_GRID", "DS_ORIGEM_FINALIZACAO",
    )]

    def __init__(self, rows):
        self.rows = rows
        self.closed = False
        self.args = None
        self.statement = None

    def execute(self, statement, args):
        self.statement, self.args = statement, args

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, rows):
        self.fake_cursor = FakeCursor(rows)

    def cursor(self):
        return self.fake_cursor


def test_get_audit_group_details_maps_columns_and_closes_cursor():
    connection = FakeConnection([(
        12, 2, datetime(2026, 10, 5), 8, "Grupo A", "Daniel", "Nota", "01:30", "00:20",
        "Aline", "Grupo B", datetime(2026, 10, 4), "Encaminhado", "Externo",
    )])

    result = get_audit_group_details(connection, 9885)

    assert result == [{
        "sequence": 12, "orderSequence": 2, "releaseDate": datetime(2026, 10, 5),
        "groupSequence": 8, "groupName": "Grupo A", "currentAuditor": "Daniel",
        "observation": "Nota", "analysisTime": "01:30", "auditorTime": "00:20",
        "forwardedBy": "Aline", "forwardedToGroup": "Grupo B",
        "forwardedAt": datetime(2026, 10, 4), "forwardingObservation": "Encaminhado",
        "actionOrigin": "Externo",
    }]
    assert connection.fake_cursor.args == {"audit_number": 9885}
    assert "ORDER BY a.nr_sequencia" in connection.fake_cursor.statement
    assert connection.fake_cursor.closed


def test_get_audit_group_details_returns_empty_and_closes_on_error():
    connection = FakeConnection([])
    assert get_audit_group_details(connection, 9885) == []
    assert connection.fake_cursor.closed

    class ErrorCursor(FakeCursor):
        def execute(self, *_args):
            raise RuntimeError("db error")

    error_connection = FakeConnection([])
    error_connection.fake_cursor = ErrorCursor([])
    with pytest.raises(RuntimeError, match="db error"):
        get_audit_group_details(error_connection, 9885)
    assert error_connection.fake_cursor.closed
