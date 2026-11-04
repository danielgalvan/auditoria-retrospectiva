import pytest
from fastapi.testclient import TestClient

from app.security.session import require_authenticated_connection
from app.main import app
from app.routers.observability import performance_metrics as metrics_model
from app.services.observability import performance_metrics

from tests.audit_endpoint_helpers import as_managed_connection


class FakeCursor:
    def __init__(self, rows=None, error=None):
        self.result = FakeResultCursor(rows or [])
        self.error = error
        self.calls = []
        self.closed = False

    def var(self, _type):
        return FakeVar(self.result)

    def callproc(self, name, args):
        self.calls.append((name, args))
        if self.error:
            raise self.error

    def close(self):
        self.closed = True


class FakeResultCursor:
    description = [("DS_ENDPOINT",), ("REQUEST_COUNT",)]

    def __init__(self, rows):
        self.rows = rows
        self.closed = False

    def fetchall(self):
        return self.rows

    def close(self):
        self.closed = True


class FakeVar:
    def __init__(self, value):
        self.value = value

    def getvalue(self):
        return self.value


class FakeConnection:
    def __init__(self, cursor):
        self.cursor_instance = cursor
        self.commits = 0
        self.closed = False

    def cursor(self):
        return self.cursor_instance

    def commit(self):
        self.commits += 1

    def close(self):
        self.closed = True


class FakeBackgroundTasks:
    def __init__(self):
        self.tasks = []

    def add_task(self, function, *args, **kwargs):
        self.tasks.append((function, args, kwargs))


def test_record_metric_uses_a_dedicated_connection(monkeypatch):
    metric_connection = FakeConnection(FakeCursor())
    monkeypatch.setattr(
        performance_metrics, "get_connection", lambda name: metric_connection
    )

    performance_metrics.record_endpoint_metric(
        "OPS_Projetos", "/audits/search", "POST", 12.3, result_count=4
    )

    assert metric_connection.commits == 1
    assert metric_connection.closed is True
    call = metric_connection.cursor_instance.calls[0]
    assert call[0] == "INTERFACE_METRICA_ENDPOINT_PCK.REGISTRAR"
    assert call[1][3] == "S"
    assert call[1][5] == 4


def test_schedule_metric_defers_oracle_write_until_after_the_response():
    background_tasks = FakeBackgroundTasks()

    performance_metrics.schedule_endpoint_metric(
        background_tasks, "OPS_Projetos", "/audits/search", "POST", 12.3
    )

    assert len(background_tasks.tasks) == 1
    assert background_tasks.tasks[0][0] is performance_metrics.record_endpoint_metric


def test_metrics_summary_translates_repository_error():
    connection = FakeConnection(FakeCursor(error=RuntimeError("table missing")))

    with pytest.raises(performance_metrics.EndpointMetricsUnavailableError):
        performance_metrics.get_endpoint_metrics_summary(connection, 24)


def test_metrics_endpoint_returns_summary(monkeypatch):
    connection = FakeConnection(FakeCursor())
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos"
    }
    monkeypatch.setattr(
        metrics_model,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        metrics_model,
        "get_endpoint_metrics_summary",
        lambda *_: [{"ds_endpoint": "/audits/search", "request_count": 2}],
    )
    try:
        with TestClient(app) as client:
            response = client.get("/metrics/endpoints?connection=OPS_Projetos&hours=24")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json() == [{"ds_endpoint": "/audits/search", "request_count": 2}]
    assert connection.closed is True


def test_metrics_endpoint_returns_503_when_repository_is_unavailable(monkeypatch):
    connection = FakeConnection(FakeCursor())
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos"
    }
    monkeypatch.setattr(
        metrics_model,
        "managed_user_connection",
        as_managed_connection(lambda *_: connection),
    )
    monkeypatch.setattr(
        metrics_model,
        "get_endpoint_metrics_summary",
        lambda *_: (_ for _ in ()).throw(
            performance_metrics.EndpointMetricsUnavailableError("instale a tabela")
        ),
    )
    try:
        with TestClient(app) as client:
            response = client.get("/metrics/endpoints?connection=OPS_Projetos")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 503
    assert response.json()["detail"] == "instale a tabela"


def test_record_metric_failure_does_not_propagate_and_closes_resources(
    monkeypatch, caplog
):
    connection = FakeConnection(FakeCursor(error=RuntimeError("table missing")))
    monkeypatch.setattr(performance_metrics, "get_connection", lambda _: connection)
    performance_metrics.record_endpoint_metric(
        "OPS_Projetos", "/audits/search", "POST", 12, error=RuntimeError("query failed")
    )
    assert connection.commits == 0
    assert connection.cursor_instance.closed is True
    assert connection.closed is True
    assert (
        connection.cursor_instance.calls[0][0]
        == "INTERFACE_METRICA_ENDPOINT_PCK.REGISTRAR"
    )
    assert connection.cursor_instance.calls[0][1][3] == "E"
    assert (
        "Falha ao persistir métrica de endpoint Oracle (RuntimeError)." in caplog.text
    )
    assert "table missing" not in caplog.text


def test_record_metric_connection_failure_does_not_propagate(monkeypatch, caplog):
    def unavailable(_):
        raise RuntimeError("Oracle offline")

    monkeypatch.setattr(performance_metrics, "get_connection", unavailable)
    performance_metrics.record_endpoint_metric(
        "OPS_Projetos", "/audits/search", "GET", 1
    )
    assert (
        "Falha ao persistir métrica de endpoint Oracle (RuntimeError)." in caplog.text
    )
    assert "Oracle offline" not in caplog.text


def test_schedule_metric_without_background_tasks_records_immediately(monkeypatch):
    calls = []
    monkeypatch.setattr(
        performance_metrics,
        "record_endpoint_metric",
        lambda *args, **kwargs: calls.append((args, kwargs)),
    )
    performance_metrics.schedule_endpoint_metric(
        None, "OPS_Projetos", "/audits", "GET", 1, result_count=3
    )
    assert calls == [(("OPS_Projetos", "/audits", "GET", 1), {"result_count": 3})]


def test_metrics_summary_maps_columns_and_applies_filters():
    cursor = FakeCursor(rows=[("/audits", 3)])
    connection = FakeConnection(cursor)
    assert performance_metrics.get_endpoint_metrics_summary(
        connection, 12, "/audits"
    ) == [{"ds_endpoint": "/audits", "request_count": 3}]
    assert cursor.calls[0][0] == "INTERFACE_METRICA_ENDPOINT_PCK.OBTER_RESUMO"
    assert cursor.calls[0][1][:2] == [12, "/audits"]
    assert cursor.closed is True
    assert cursor.result.closed is True
