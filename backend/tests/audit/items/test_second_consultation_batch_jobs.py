from concurrent.futures import ThreadPoolExecutor
from threading import Event, Lock
import time

import pytest

from app.services.audit.items import second_consultation_batch_jobs as jobs


class FakeConnection:
    def __init__(self):
        self.closed = False

    def close(self):
        self.closed = True


class CapturingExecutor:
    def __init__(self, max_workers):
        self.executor = ThreadPoolExecutor(max_workers=max_workers)
        self.futures = []

    def submit(self, *args, **kwargs):
        future = self.executor.submit(*args, **kwargs)
        self.futures.append(future)
        return future

    def wait(self):
        for future in self.futures:
            future.result(timeout=5)

    def shutdown(self):
        self.executor.shutdown(wait=True)


def test_batch_processes_analyses_in_parallel_with_limit_and_continues_after_failure(
    monkeypatch,
):
    executor = CapturingExecutor(jobs._MAX_PARALLEL_ANALYSES)
    monkeypatch.setattr(jobs, "_EXECUTOR", executor)
    monkeypatch.setattr(jobs, "get_user_connection", lambda *_args: FakeConnection())
    monkeypatch.setattr(
        jobs, "register_second_consultation_batch", lambda *_args, **_kwargs: None
    )
    monkeypatch.setattr(
        jobs, "mark_second_consultation_analysis_running", lambda *_args: True
    )
    monkeypatch.setattr(jobs, "record_audit_event", lambda *_args, **_kwargs: None)
    monkeypatch.setattr(
        jobs,
        "get_second_consultation_batch_progress",
        lambda *_args, **_kwargs: {"status": "running", "totalAnalyses": 4},
    )

    lock = Lock()
    two_workers_started = Event()
    active_workers = 0
    peak_workers = 0
    processed = []
    persisted = []

    def execute(_connection, *, audit_number, **_kwargs):
        nonlocal active_workers, peak_workers
        with lock:
            active_workers += 1
            peak_workers = max(peak_workers, active_workers)
            if active_workers >= 2:
                two_workers_started.set()
        try:
            if not two_workers_started.wait(timeout=3):
                raise AssertionError("As análises não foram executadas em paralelo.")
            time.sleep(0.02)
            processed.append(audit_number)
            if audit_number == 2:
                return {
                    "analysisNumber": audit_number,
                    "status": "failed",
                    "reason": "Falha simulada nesta análise.",
                    "attemptedGuides": 1,
                    "processedGuides": 0,
                    "processedItems": 0,
                }
            return {
                "analysisNumber": audit_number,
                "status": "succeeded",
                "attemptedGuides": 1,
                "processedGuides": 1,
                "processedItems": 2,
            }
        finally:
            with lock:
                active_workers -= 1

    monkeypatch.setattr(jobs, "execute_second_consultation_analysis", execute)
    monkeypatch.setattr(
        jobs,
        "_persist_result",
        lambda _connection_name, _session, _batch_id, _audit_number, result, _connection: (
            persisted.append(result)
        ),
    )

    try:
        result = jobs.start_second_consultation_batch(
            connection_name="OPS",
            session={"username": "t3590", "establishment": 1},
            scope="selected",
            decision="liberar",
            targets={
                number: [{"guideSequence": number * 10}] for number in range(1, 5)
            },
            eligible=[
                (number, 203, [{"guideSequence": number * 10}])
                for number in range(1, 5)
            ],
            preflight_results=[],
        )
        executor.wait()
    finally:
        executor.shutdown()

    assert result["status"] == "running"
    assert jobs._MAX_PARALLEL_ANALYSES == 2
    assert 2 <= peak_workers <= jobs._MAX_PARALLEL_ANALYSES
    assert sorted(processed) == [1, 2, 3, 4]
    assert sorted(item["analysisNumber"] for item in persisted) == [1, 2, 3, 4]
    assert (
        next(item for item in persisted if item["analysisNumber"] == 2)["status"]
        == "failed"
    )
    assert sum(item["status"] == "succeeded" for item in persisted) == 3


@pytest.mark.parametrize(
    ("result", "expected"),
    [
        ({"status": "succeeded"}, "SUCCEEDED"),
        ({"status": "skipped"}, "DENIED"),
        ({"status": "failed", "processedGuides": 1}, "PARTIAL"),
        ({"status": "failed", "processedItems": 1}, "PARTIAL"),
        ({"status": "failed"}, "FAILED"),
    ],
)
def test_public_outcome_reflects_success_denial_partial_and_failure(result, expected):
    assert jobs._public_outcome(result) == expected


def test_empty_batch_returns_completed_without_opening_connections_or_submitting(
    monkeypatch,
):
    monkeypatch.setattr(jobs, "get_user_connection", lambda *_: pytest.fail())
    monkeypatch.setattr(
        jobs._EXECUTOR, "submit", lambda *_args, **_kwargs: pytest.fail()
    )

    result = jobs.start_second_consultation_batch(
        connection_name="OPS",
        session={"username": "t3590"},
        scope="selected",
        decision="liberar",
        targets={},
        eligible=[],
        preflight_results=[],
    )

    assert result["status"] == "completed"
    assert result["batchId"] is None
    assert result["totalAnalyses"] == 0
    assert result["results"] == []


def test_registration_failure_closes_connection_and_does_not_schedule_tasks(
    monkeypatch,
):
    connection = FakeConnection()
    monkeypatch.setattr(jobs, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        jobs,
        "register_second_consultation_batch",
        lambda *_args, **_kwargs: (_ for _ in ()).throw(
            RuntimeError("registro falhou")
        ),
    )
    monkeypatch.setattr(
        jobs._EXECUTOR, "submit", lambda *_args, **_kwargs: pytest.fail()
    )

    with pytest.raises(RuntimeError, match="registro falhou"):
        jobs.start_second_consultation_batch(
            connection_name="OPS",
            session={"username": "t3590"},
            scope="selected",
            decision="liberar",
            targets={1: [{"guideSequence": 10}]},
            eligible=[(1, 203, [{"guideSequence": 10}])],
            preflight_results=[],
        )

    assert connection.closed


def test_enqueue_failure_persists_failure_for_every_unsubmitted_analysis(monkeypatch):
    connections = []

    def get_connection(*_args):
        connection = FakeConnection()
        connections.append(connection)
        return connection

    class RejectingExecutor:
        def submit(self, *_args, **_kwargs):
            raise RuntimeError("executor indisponível")

    persisted = []
    monkeypatch.setattr(jobs, "get_user_connection", get_connection)
    monkeypatch.setattr(
        jobs, "register_second_consultation_batch", lambda *_args, **_kwargs: None
    )
    monkeypatch.setattr(jobs, "_EXECUTOR", RejectingExecutor())
    monkeypatch.setattr(
        jobs,
        "finish_second_consultation_analysis",
        lambda _connection, _batch_id, audit_number, result: persisted.append(
            (audit_number, result)
        ),
    )
    monkeypatch.setattr(
        jobs,
        "get_second_consultation_batch_progress",
        lambda *_args, **_kwargs: {"status": "completed", "failedCount": 2},
    )

    result = jobs.start_second_consultation_batch(
        connection_name="OPS",
        session={"username": "t3590", "establishment": 1},
        scope="unselected",
        decision="glosar",
        targets={1: [{"guideSequence": 10}], 2: [{"guideSequence": 20}]},
        eligible=[(1, 203, [{"guideSequence": 10}]), (2, 203, [{"guideSequence": 20}])],
        preflight_results=[],
    )

    assert result == {"status": "completed", "failedCount": 2}
    assert [analysis for analysis, _ in persisted] == [1, 2]
    assert all(value["status"] == "failed" for _, value in persisted)
    assert all("executor indisponível" in value["reason"] for _, value in persisted)
    assert all(connection.closed for connection in connections)


def test_persist_result_retries_with_new_connection_after_write_failure(monkeypatch):
    original = FakeConnection()
    fallback = FakeConnection()
    calls = []
    monkeypatch.setattr(jobs, "get_connection", lambda _name: fallback)

    def finish(connection, *_args):
        calls.append(connection)
        if connection is original:
            raise RuntimeError("conexão da análise caiu")

    monkeypatch.setattr(jobs, "finish_second_consultation_analysis", finish)

    jobs._persist_result("OPS", {}, "batch-1", 5848, {"status": "failed"}, original)

    assert calls == [original, fallback]
    assert fallback.closed
    assert not original.closed


def test_persist_result_closes_new_connection_after_success(monkeypatch):
    connection = FakeConnection()
    writes = []
    monkeypatch.setattr(jobs, "get_connection", lambda _name: connection)
    monkeypatch.setattr(
        jobs,
        "finish_second_consultation_analysis",
        lambda conn, *_args: writes.append(conn),
    )

    jobs._persist_result("OPS", {}, "batch-1", 5848, {"status": "succeeded"}, None)

    assert writes == [connection]
    assert connection.closed


def test_worker_marks_analysis_skipped_when_it_is_no_longer_pending(monkeypatch):
    connection = FakeConnection()
    persisted = []
    events = []
    monkeypatch.setattr(jobs, "get_user_connection", lambda *_: connection)
    monkeypatch.setattr(
        jobs, "mark_second_consultation_analysis_running", lambda *_: False
    )
    monkeypatch.setattr(
        jobs,
        "execute_second_consultation_analysis",
        lambda *_args, **_kwargs: pytest.fail(),
    )
    monkeypatch.setattr(
        jobs,
        "_persist_result",
        lambda _connection_name, session, _batch_id, _audit, result, passed_connection: (
            persisted.append((session, result, passed_connection))
        ),
    )
    monkeypatch.setattr(
        jobs,
        "record_audit_event",
        lambda *_args, **kwargs: events.append(kwargs),
    )
    session = {"username": "t3590"}

    jobs._run_analysis(
        batch_id="batch-1",
        connection_name="OPS",
        session=session,
        audit_number=5848,
        guides=[{"guideSequence": 443}],
        decision="liberar",
        scope="selected",
    )

    worker_session, result, passed_connection = persisted[0]
    assert worker_session == session
    assert worker_session is not session
    assert result["status"] == "skipped"
    assert passed_connection is connection
    assert connection.closed
    assert events[0]["outcome"] == "DENIED"


def test_worker_records_connection_failure_and_swallows_event_logging_failure(
    monkeypatch,
):
    persisted = []
    monkeypatch.setattr(
        jobs,
        "get_user_connection",
        lambda *_: (_ for _ in ()).throw(RuntimeError("Oracle indisponível")),
    )
    monkeypatch.setattr(
        jobs,
        "_persist_result",
        lambda _connection_name, _session, _batch_id, _audit, result, connection: (
            persisted.append((result, connection))
        ),
    )
    monkeypatch.setattr(
        jobs,
        "record_audit_event",
        lambda *_args, **_kwargs: (_ for _ in ()).throw(
            RuntimeError("log indisponível")
        ),
    )

    jobs._run_analysis(
        batch_id="batch-1",
        connection_name="OPS",
        session={"username": "t3590"},
        audit_number=5848,
        guides=[{"guideSequence": 443}],
        decision="glosar",
        scope="selected",
    )

    result, connection = persisted[0]
    assert connection is None
    assert result["status"] == "failed"
    assert result["reason"] == "Oracle indisponível"
