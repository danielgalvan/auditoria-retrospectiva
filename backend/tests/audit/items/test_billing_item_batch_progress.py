from app.services.audit.items import billing_item_batch_progress as progress


def setup_store(monkeypatch):
    monkeypatch.setattr(progress, "_progress_by_operation", {})
    monkeypatch.setattr(progress, "_active_by_analysis", {})


def test_reserves_one_running_batch_per_analysis_and_scopes_by_connection(monkeypatch):
    setup_store(monkeypatch)

    assert progress.start_billing_item_batch_progress(
        "op-1",
        audit_number=3702,
        transaction_id=865,
        connection="OPS",
        username="t3590",
        operation="gloss",
        total=4,
    )
    assert not progress.start_billing_item_batch_progress(
        "op-2",
        audit_number=3702,
        transaction_id=866,
        connection="OPS",
        username="t1000",
        operation="release",
        total=2,
    )
    assert progress.start_billing_item_batch_progress(
        "op-3",
        audit_number=3702,
        transaction_id=865,
        connection="OPS_Projetos",
        username="t3590",
        operation="gloss",
        total=1,
    )

    assert progress.is_billing_item_batch_running("OPS", 3702)
    assert progress.get_active_billing_item_batch("OPS", 3702)["operationId"] == "op-1"
    assert progress.get_active_billing_item_batch("OPS_Projetos", 3702)["operationId"] == "op-3"


def test_updates_progress_completes_batch_and_releases_analysis_lock(monkeypatch):
    setup_store(monkeypatch)
    progress.start_billing_item_batch_progress(
        "op-1",
        audit_number=3702,
        transaction_id=865,
        connection="OPS",
        username="t3590",
        operation="gloss",
        total=5,
        purpose="total_gloss",
        display_details={"reasonDescription": "ACM"},
    )
    progress.mark_billing_item_batch_running("op-1")
    progress.update_billing_item_batch_progress(
        "op-1",
        {
            "processed": 3,
            "total": 5,
            "succeeded": 2,
            "failures": 1,
            "failure_samples": [{"client_id": "item-3", "message": "Falhou"}],
        },
    )

    active = progress.get_active_billing_item_batch("OPS", 3702)
    assert active["status"] == "running"
    assert active["processed"] == 3
    assert active["succeededCount"] == 2
    assert active["failureCount"] == 1
    assert active["failureSamples"] == [{"clientId": "item-3", "message": "Falhou"}]

    progress.complete_billing_item_batch_progress(
        "op-1",
        {
            "transaction_id": 866,
            "elapsed_ms": 1200,
            "succeeded": [{"client_id": "item-1"}, {"client_id": "item-2"}],
            "failures": [
                {"client_id": "item-3", "message": "Falhou"},
                {"client_id": "item-4", "message": "Falhou 2"},
                {"client_id": "item-5", "message": "Falhou 3"},
            ],
        },
    )
    assert not progress.is_billing_item_batch_running("OPS", 3702)
    assert progress.get_active_billing_item_batch("OPS", 3702) is None

    jobs = progress.list_billing_item_batch_progress(connection="OPS", username="t3590")
    assert jobs == [
        {
            "operationId": "op-1",
            "auditNumber": 3702,
            "transactionId": 866,
            "operation": "gloss",
            "purpose": "total_gloss",
            "displayDetails": {"reasonDescription": "ACM"},
            "status": "completed",
            "processed": 5,
            "total": 5,
            "succeededCount": 2,
            "failureCount": 3,
            "failureSamples": [
                {"clientId": "item-3", "message": "Falhou"},
                {"clientId": "item-4", "message": "Falhou 2"},
                {"clientId": "item-5", "message": "Falhou 3"},
            ],
            "elapsedMs": 1200,
            "error": None,
        }
    ]


def test_discards_failed_submission_unlocks_and_limits_list_to_user(monkeypatch):
    setup_store(monkeypatch)
    progress.start_billing_item_batch_progress(
        "op-1",
        audit_number=3702,
        transaction_id=865,
        connection="OPS",
        username="t3590",
        operation="release",
        total=2,
    )
    progress.fail_billing_item_batch_progress("op-1", "Não entrou na fila")
    progress.start_billing_item_batch_progress(
        "op-2",
        audit_number=3702,
        transaction_id=865,
        connection="OPS",
        username="t1000",
        operation="release",
        total=2,
    )
    assert progress.is_billing_item_batch_running("OPS", 3702)
    failed = progress.list_billing_item_batch_progress(connection="OPS", username="t3590")
    assert failed[0]["status"] == "failed"
    assert failed[0]["error"] == "Não entrou na fila"
    assert progress.list_billing_item_batch_progress(connection="OPS", username="t1000")[0][
        "operationId"
    ] == "op-2"

    progress.discard_billing_item_batch_progress("op-2")
    assert progress.list_billing_item_batch_progress(connection="OPS", username="t1000") == []


def test_removes_expired_terminal_progress_and_rejects_duplicate_operation_id(monkeypatch):
    setup_store(monkeypatch)
    clock = [100.0]
    monkeypatch.setattr(progress, "monotonic", lambda: clock[0])
    assert progress.start_billing_item_batch_progress(
        "op-1",
        audit_number=3702,
        transaction_id=865,
        connection="OPS",
        username="t3590",
        operation="gloss",
        total=1,
    )
    assert not progress.start_billing_item_batch_progress(
        "op-1",
        audit_number=3703,
        transaction_id=865,
        connection="OPS",
        username="t3590",
        operation="gloss",
        total=1,
    )
    progress.fail_billing_item_batch_progress("op-1", "Falhou")

    clock[0] += progress._PROGRESS_TTL_SECONDS + 1
    assert progress.list_billing_item_batch_progress(connection="OPS", username="t3590") == []
    assert progress.start_billing_item_batch_progress(
        "op-1",
        audit_number=3703,
        transaction_id=865,
        connection="OPS",
        username="t3590",
        operation="gloss",
        total=1,
    )
