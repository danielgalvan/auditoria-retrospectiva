from app.services.observability.application_logs import clear_logs, get_logs, record_log, render_sql_with_parameters


def test_clear_logs_removes_only_the_selected_category():
    clear_logs()
    record_log("error", "test_error", "Erro de teste")
    record_log("query", "test_query", "Consulta de teste")
    record_log("procedure", "test_procedure", "Procedure de teste")

    removed_count = clear_logs("query")

    assert removed_count == 1
    assert [entry["event"] for entry in get_logs()] == ["test_procedure", "test_error"]

    clear_logs()


def test_sql_diagnostic_preserves_literal_backslashes_and_bind_name_boundaries():
    rendered = render_sql_with_parameters(
        "select :path, :path, :path_extra from dual",
        {"path": r"C:\temp\arquivo.pdf"},
    )
    assert rendered == r"select C:\temp\arquivo.pdf, C:\temp\arquivo.pdf, :path_extra from dual"


def test_log_filter_and_limits_preserve_the_most_recent_events():
    clear_logs()
    try:
        record_log("error", "first", "Erro")
        record_log("query", "second", "Consulta", {"rows": 2})
        record_log("error", "last", "Erro recente")
        assert [entry["event"] for entry in get_logs("error", 1)] == ["last"]
        assert [entry["event"] for entry in get_logs(limit=0)] == ["last"]
        assert get_logs("query")[0]["details"]["rows"] == 2
        assert clear_logs() == 3
        assert get_logs() == []
    finally:
        clear_logs()
