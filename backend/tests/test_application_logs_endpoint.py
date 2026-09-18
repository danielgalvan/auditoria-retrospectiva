import pytest
from fastapi.testclient import TestClient

from app.security.session import require_authenticated_connection
from app.main import app
from app.services.application_logs import clear_logs, get_logs, record_log


@pytest.fixture
def client():
    app.dependency_overrides[require_authenticated_connection] = lambda: {
        "connection": "OPS_Projetos"
    }
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_clear_application_logs_removes_only_the_selected_category(client):
    clear_logs()
    record_log("error", "test_error", "Erro de teste")
    record_log("query", "test_query", "Consulta de teste")
    record_log("procedure", "test_procedure", "Procedure de teste")

    response = client.delete("/logs/?connection=OPS_Projetos&category=query")

    assert response.status_code == 200
    assert response.json() == {"removedCount": 1}
    assert [entry["event"] for entry in get_logs()] == ["test_procedure", "test_error"]
    clear_logs()
