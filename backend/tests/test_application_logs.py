from app.services.application_logs import clear_logs, get_logs, record_log


def test_clear_logs_removes_only_the_selected_category():
    clear_logs()
    record_log("error", "test_error", "Erro de teste")
    record_log("query", "test_query", "Consulta de teste")
    record_log("procedure", "test_procedure", "Procedure de teste")

    removed_count = clear_logs("query")

    assert removed_count == 1
    assert [entry["event"] for entry in get_logs()] == ["test_procedure", "test_error"]

    clear_logs()
