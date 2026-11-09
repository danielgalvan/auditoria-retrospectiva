import json

import pytest

from app.services.audit.items import billing_item_batch_progress as progress


class FakeVar:
    def __init__(self, value=None):
        self.value = value

    def setvalue(self, _position, value):
        self.value = value

    def getvalue(self):
        return self.value


class FakeRowsCursor:
    def __init__(self, rows):
        self.rows = rows
        self.closed = False

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeCursor:
    def __init__(self, responses=None, rows=None, error=None):
        self.responses = responses or {}
        self.rows = rows or []
        self.error = error
        self.calls = []
        self.closed = False

    def var(self, _type, **_kwargs):
        return FakeVar()

    def callproc(self, name, parameters):
        self.calls.append((name, parameters))
        if self.error:
            raise self.error
        procedure = name.rsplit(".", 1)[1]
        if procedure in {"REGISTRAR", "MARCAR_EXECUTANDO"}:
            parameters[-1].setvalue(0, self.responses.get(procedure, "S"))
        elif procedure in {"OBTER_ATIVO", "LISTAR"}:
            parameters[-1].setvalue(0, FakeRowsCursor(self.rows))

    def close(self):
        self.closed = True


class FakeConnection:
    def __init__(self, cursor):
        self.fake_cursor = cursor
        self.commits = 0
        self.rollbacks = 0

    def cursor(self):
        return self.fake_cursor

    def commit(self):
        self.commits += 1

    def rollback(self):
        self.rollbacks += 1


def test_reserves_batch_in_oracle_and_reports_active_analysis_conflict():
    cursor = FakeCursor(responses={"REGISTRAR": "N"})
    connection = FakeConnection(cursor)

    accepted = progress.start_billing_item_batch_progress(
        connection,
        "op-1",
        audit_number=3702,
        transaction_id=865,
        connection="OPS",
        username="t3590",
        operation="gloss",
        total=4,
        purpose="total_gloss",
        display_details={"reasonDescription": "ACM"},
    )

    procedure, parameters = cursor.calls[0]
    assert procedure.endswith(".REGISTRAR")
    assert parameters[:7] == ["op-1", "OPS", 3702, 865, "t3590", "gloss", "total_gloss"]
    assert json.loads(parameters[7].getvalue()) == {"reasonDescription": "ACM"}
    assert parameters[8] == 4
    assert accepted is False
    assert connection.commits == 1
    assert connection.rollbacks == 0


def test_updates_and_completes_batch_with_per_item_results():
    cursor = FakeCursor()
    connection = FakeConnection(cursor)
    partial = {
        "processed": 2,
        "total": 3,
        "succeeded": 1,
        "failures": 1,
        "failure_samples": [{"client_id": "item-2", "message": "Motivo inválido"}],
        "elapsed_ms": 950,
    }

    progress.update_billing_item_batch_progress(connection, "op-1", partial)
    _, update_parameters = cursor.calls[-1]
    assert json.loads(update_parameters[-1].getvalue()) == {
        "failures": [{"client_id": "item-2", "message": "Motivo inválido"}],
        "elapsed_ms": 950,
    }

    result = {
        "transaction_id": 866,
        "elapsed_ms": 1200,
        "succeeded": [{"client_id": "item-1"}, {"client_id": "item-3"}],
        "failures": [{"client_id": "item-2", "message": "Motivo inválido"}],
    }
    progress.complete_billing_item_batch_progress(connection, "op-1", result)

    procedure, parameters = cursor.calls[-1]
    assert procedure.endswith(".CONCLUIR")
    assert parameters[1:5] == [866, 3, 2, 1]
    assert json.loads(parameters[-1].getvalue()) == {
        "elapsed_ms": 1200,
        "failures": [{"client_id": "item-2", "message": "Motivo inválido"}],
    }
    assert connection.commits == 2


def test_error_state_is_generic_and_queued_reservation_can_be_discarded():
    cursor = FakeCursor()
    connection = FakeConnection(cursor)

    progress.fail_billing_item_batch_progress(
        connection, "op-1", "ORA-00942: TASY private table stack trace"
    )
    procedure, parameters = cursor.calls[-1]
    assert procedure.endswith(".FALHAR")
    assert parameters[1] == progress._INTERRUPTED_MESSAGE
    assert "ORA-" not in parameters[1]

    progress.discard_billing_item_batch_progress(connection, "op-1")
    assert cursor.calls[-1][0].endswith(".DESCARTAR")
    assert connection.commits == 2


def test_reads_persisted_active_and_user_scoped_jobs():
    result = {
        "elapsed_ms": 95,
        "succeeded": [{"client_id": "item-1"}],
        "failures": [{"client_id": "item-2", "message": "Motivo inválido"}],
    }
    row = (
        "op-1",
        "OPS",
        3702,
        866,
        "gloss",
        "selected_items",
        json.dumps({"reasonDescription": "ACM"}),
        "running",
        2,
        4,
        1,
        1,
        json.dumps(result),
        None,
    )
    cursor = FakeCursor(rows=[row])
    connection = FakeConnection(cursor)

    active = progress.get_active_billing_item_batch(connection, "OPS", 3702)
    assert progress.is_billing_item_batch_running(connection, "OPS", 3702)
    listed = progress.list_billing_item_batch_progress(
        connection, connection="OPS", username="t3590", limit=100
    )

    assert active["operationId"] == "op-1"
    assert active["transactionId"] == 866
    assert active["displayDetails"] == {"reasonDescription": "ACM"}
    assert active["failureSamples"] == [
        {"clientId": "item-2", "message": "Motivo inválido"}
    ]
    assert active["elapsedMs"] == 95
    assert listed == [active]
    assert [call[0].rsplit(".", 1)[1] for call in cursor.calls] == [
        "OBTER_ATIVO",
        "OBTER_ATIVO",
        "LISTAR",
    ]


def test_failed_database_update_rolls_back_and_closes_cursor():
    cursor = FakeCursor(error=RuntimeError("db unavailable"))
    connection = FakeConnection(cursor)

    with pytest.raises(RuntimeError, match="db unavailable"):
        progress.mark_billing_item_batch_running(connection, "op-1")

    assert connection.rollbacks == 1
    assert connection.commits == 0
    assert cursor.closed
