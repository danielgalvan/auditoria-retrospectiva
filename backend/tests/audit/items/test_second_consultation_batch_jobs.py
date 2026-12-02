from concurrent.futures import ThreadPoolExecutor
from threading import Event, Lock
import time

from app.services.audit.items import second_consultation_batch_jobs as jobs


class FakeConnection:
    def close(self):
        pass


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
    monkeypatch.setattr(jobs, "register_second_consultation_batch", lambda *_args, **_kwargs: None)
    monkeypatch.setattr(jobs, "mark_second_consultation_analysis_running", lambda *_args: True)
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
        lambda _connection_name, _session, _batch_id, _audit_number, result, _connection: persisted.append(
            result
        ),
    )

    try:
        result = jobs.start_second_consultation_batch(
            connection_name="OPS",
            session={"username": "t3590", "establishment": 1},
            scope="selected",
            decision="liberar",
            targets={number: [{"guideSequence": number * 10}] for number in range(1, 5)},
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
    assert next(item for item in persisted if item["analysisNumber"] == 2)["status"] == "failed"
    assert sum(item["status"] == "succeeded" for item in persisted) == 3
