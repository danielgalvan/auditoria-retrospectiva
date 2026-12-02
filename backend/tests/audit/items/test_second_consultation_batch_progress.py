import json
from datetime import datetime, timezone

from app.services.audit.items import second_consultation_batch_progress as progress
from app.services.audit.items import (
    second_consultation_batch_progress_read as progress_read,
)


class FakeVariable:
    def __init__(self):
        self.value = None

    def setvalue(self, _position, value):
        self.value = value

    def getvalue(self):
        return self.value


class FakeResultCursor:
    def __init__(self, rows):
        self.rows = rows
        self.closed = False

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeCursor:
    def __init__(self, rows=None):
        self.rows = rows or []
        self.calls = []
        self.outputs = {}
        self.result_cursor = None

    def var(self, *_args, **_kwargs):
        return FakeVariable()

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))
        if name.endswith("MARCAR_EXECUTANDO"):
            parameters[2].setvalue(0, "S")
        elif name.endswith("OBTER_LOTE"):
            self.result_cursor = FakeResultCursor(self.rows)
            parameters[4].setvalue(0, self.result_cursor)

    def close(self):
        pass


class FakeConnection:
    def __init__(self, rows=None):
        self.cursor_instance = FakeCursor(rows)

    def cursor(self):
        return self.cursor_instance


def test_register_batch_delegates_state_and_code_mapping_to_oracle():
    connection = FakeConnection()
    progress.register_second_consultation_batch(
        connection,
        batch_id="batch-1",
        connection_name="OPS",
        establishment=1,
        username="t3590",
        scope="selected",
        decision="liberar",
        targets={
            5890: [{"guideSequence": 501}],
            5891: [{"guideSequence": 502}],
        },
        eligible=[(5890, 203, [{"guideSequence": 501}])],
        preflight_results=[
            {
                "analysisNumber": 5891,
                "status": "skipped",
                "reason": "Análise já finalizada.",
            }
        ],
    )

    procedure, parameters = connection.cursor_instance.calls[0]
    assert procedure == "INTERFACE_AUD_SEG_CONS_LOTE_PCK.REGISTRAR_LOTE"
    payload = json.loads(parameters[0].getvalue())
    assert payload["decision"] == "liberar"
    assert payload["scope"] == "selected"
    assert payload["analyses"] == [
        {
            "number": 5890,
            "guideCount": 1,
            "eligible": "S",
            "status": "failed",
            "reason": None,
        },
        {
            "number": 5891,
            "guideCount": 1,
            "eligible": "N",
            "status": "skipped",
            "reason": "Análise já finalizada.",
        },
    ]


def test_mark_analysis_running_uses_oracle_state_transition():
    connection = FakeConnection()

    accepted = progress.mark_second_consultation_analysis_running(
        connection, "batch-1", 5890
    )

    procedure, parameters = connection.cursor_instance.calls[0]
    assert procedure == "INTERFACE_AUD_SEG_CONS_LOTE_PCK.MARCAR_EXECUTANDO"
    assert parameters[:2] == ["batch-1", 5890]
    assert accepted is True


def test_finish_analysis_delegates_terminal_status_to_oracle():
    connection = FakeConnection()
    result = {
        "analysisNumber": 5890,
        "status": "succeeded",
        "attemptedGuides": 2,
        "processedGuides": 2,
        "processedItems": 5,
    }

    progress.finish_second_consultation_analysis(connection, "batch-1", 5890, result)

    procedure, parameters = connection.cursor_instance.calls[0]
    assert procedure == "INTERFACE_AUD_SEG_CONS_LOTE_PCK.FINALIZAR_ANALISE_LOTE"
    assert parameters[:6] == ["batch-1", 5890, "succeeded", 2, 2, 5]
    assert json.loads(parameters[6].getvalue()) == result


def test_get_progress_delegates_expiration_and_query_to_oracle():
    now = datetime(2026, 12, 2, tzinfo=timezone.utc)
    result = {
        "failures": [{"guideNumber": "444", "reason": "Falha simulada."}],
        "attemptedGuides": 2,
        "processedGuides": 1,
        "processedItems": 3,
    }
    connection = FakeConnection(
        [
            (
                5890,
                "S",
                "G",
                "failed",
                2,
                2,
                1,
                3,
                json.dumps(result),
                "Falha em uma guia.",
                now,
                now,
            )
        ]
    )

    response = progress_read.get_second_consultation_batch_progress(
        connection,
        "batch-1",
        connection_name="OPS",
        username="t3590",
        establishment=1,
    )

    procedure, parameters = connection.cursor_instance.calls[0]
    assert procedure == "INTERFACE_AUD_SEG_CONS_LOTE_PCK.OBTER_LOTE"
    assert parameters[:4] == ["batch-1", "OPS", "T3590", 1]
    assert response["status"] == "failed"
    assert response["guideFailureCount"] == 1
    assert response["results"][0]["analysisNumber"] == 5890
    assert connection.cursor_instance.result_cursor.closed
