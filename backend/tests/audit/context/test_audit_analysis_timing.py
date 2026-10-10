from app.services.audit.context.audit_analysis_timing import get_audit_analysis_timing


class FakeResultCursor:
    description = [
        ("NM_GRUPO_ATUAL",),
        ("QT_HORAS_ANALISE",),
        ("QT_HORAS_AUDITOR",),
        ("QT_TEMPO",),
    ]

    def __init__(self, row=("ACM Enfermagem", "01:15", "00:35", "03:20")):
        self.closed = False
        self.row = row

    def fetchone(self):
        return self.row

    def close(self):
        self.closed = True


class FakeCursor:
    def __init__(self, row=("ACM Enfermagem", "01:15", "00:35", "03:20")):
        self.result_cursor = FakeResultCursor(row)
        self.closed = False

    def var(self, _):
        return self

    def callproc(self, procedure, params):
        self.procedure = (procedure, params)

    def getvalue(self):
        return self.result_cursor

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self):
        self.cursor_instance = FakeCursor()

    def cursor(self):
        return self.cursor_instance


def test_get_audit_analysis_timing_maps_oracle_cursor():
    connection = FakeConnection()

    result = get_audit_analysis_timing(connection, 9885)

    assert result == {
        "currentGroup": "ACM Enfermagem",
        "groupAnalysisTime": "01:15",
        "auditorAnalysisTime": "00:35",
        "totalAnalysisTime": "03:20",
    }
    assert connection.cursor_instance.procedure[0] == (
        "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_TEMPOS_ANALISE"
    )
    assert connection.cursor_instance.procedure[1][0] == 9885
    assert connection.cursor_instance.result_cursor.closed is True
    assert connection.cursor_instance.closed is True


def test_get_audit_analysis_timing_returns_none_when_oracle_has_no_row():
    connection = FakeConnection()
    connection.cursor_instance.result_cursor = FakeResultCursor(None)

    assert get_audit_analysis_timing(connection, 9885) is None
    assert connection.cursor_instance.result_cursor.closed is True
    assert connection.cursor_instance.closed is True
