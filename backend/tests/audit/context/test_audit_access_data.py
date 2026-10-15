from datetime import datetime

import pytest

from app.services.audit.context.audit_access_data import get_audit_access_data


class FakeResultCursor:
    def __init__(self, columns, rows):
        self.description = [(column,) for column in columns]
        self.rows = rows
        self.closed = False

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeVar:
    def __init__(self, value=None):
        self.value = value

    def getvalue(self):
        return self.value


class FakeCursor:
    def __init__(self, log_cursor, group_cursor, analysis_minutes, viewing_minutes, error=None):
        self.log_cursor = log_cursor
        self.group_cursor = group_cursor
        self.analysis_minutes = analysis_minutes
        self.viewing_minutes = viewing_minutes
        self.error = error
        self.closed = False
        self.calls = []

    def var(self, _value_type):
        return FakeVar()

    def callproc(self, procedure, arguments):
        self.calls.append((procedure, arguments))
        if self.error:
            raise self.error
        arguments[1].value = self.log_cursor
        arguments[2].value = self.group_cursor
        arguments[3].value = self.analysis_minutes
        arguments[4].value = self.viewing_minutes

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.fake_cursor = cursor

    def cursor(self):
        return self.fake_cursor


def test_get_audit_access_data_maps_package_cursors_and_closes_them():
    log_cursor = FakeResultCursor(
        (
            "QT_TEMPO",
            "DS_ACESSO",
            "DS_PESSOA",
            "DT_INICIO_ACESSO",
            "DT_FIM_ACESSO",
            "NR_SEQ_GRUPO_AUDITOR",
        ),
        [
            (
                8.5,
                "Análise",
                "Daniel Galvan",
                datetime(2026, 10, 15, 15, 36, 30),
                datetime(2026, 10, 15, 15, 44, 30),
                8,
            )
        ],
    )
    group_cursor = FakeResultCursor(
        (
            "NR_SEQ_ORDEM",
            "DS_GRUPO",
            "QT_TEMPO_VISUALIZACAO",
            "QT_TEMPO_ANALISE",
            "NR_SEQ_GRUPO_AUDITOR",
        ),
        [(1, "Enfermagem D+31", 2.0, 8.5, 8)],
    )
    cursor = FakeCursor(log_cursor, group_cursor, 8.5, 2.0)

    result = get_audit_access_data(FakeConnection(cursor), 9885)

    assert result == {
        "logByAuditor": [
            {
                "minutes": 8.5,
                "accessType": "Análise",
                "person": "Daniel Galvan",
                "startedAt": datetime(2026, 10, 15, 15, 36, 30),
                "finishedAt": datetime(2026, 10, 15, 15, 44, 30),
                "groupSequence": 8,
            }
        ],
        "summaryByGroup": [
            {
                "orderSequence": 1,
                "groupName": "Enfermagem D+31",
                "viewingMinutes": 2.0,
                "analysisMinutes": 8.5,
                "groupSequence": 8,
            }
        ],
        "totalAnalysisMinutes": 8.5,
        "totalViewingMinutes": 2.0,
    }
    procedure, arguments = cursor.calls[0]
    assert procedure == "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_DADOS_ACESSO_ANALISE"
    assert arguments[0] == 9885
    assert cursor.closed and log_cursor.closed and group_cursor.closed


def test_get_audit_access_data_closes_call_cursor_when_package_fails():
    cursor = FakeCursor(None, None, None, None, error=RuntimeError("Oracle indisponível"))

    with pytest.raises(RuntimeError, match="Oracle indisponível"):
        get_audit_access_data(FakeConnection(cursor), 9885)

    assert cursor.closed
