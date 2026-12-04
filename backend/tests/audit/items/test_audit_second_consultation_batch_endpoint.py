from contextlib import nullcontext
from uuid import UUID

from fastapi import HTTPException
import pytest

from app.routers.audit.items import audit_second_consultation_batch as route
from app.schemas.audit.second_consultation_batch import SecondConsultationBatchPayload


def setup_batch(monkeypatch, *, audits=None):
    connection = object()
    session = {"username": "t3590", "establishment": 1}
    cached_audits = audits if audits is not None else [{"nrSeqAnalise": 5848}]
    targets = {
        5848: [
            {"guideSequence": 443, "guideNumber": "443"},
            {"guideSequence": 444, "guideNumber": "444"},
        ]
    }
    eligible = [(5848, 203, targets[5848])]
    excluded = [{"analysisNumber": 5849, "status": "skipped"}]
    monkeypatch.setattr(
        route, "get_cached_search", lambda *_args, **_kwargs: {"audits": cached_audits}
    )
    monkeypatch.setattr(
        route, "managed_user_connection", lambda *_: nullcontext(connection)
    )
    monkeypatch.setattr(
        route,
        "select_second_consultation_batch_targets",
        lambda *_: targets,
    )
    monkeypatch.setattr(
        route,
        "preflight_second_consultation_batch",
        lambda *_args, **_kwargs: (eligible, excluded),
    )
    monkeypatch.setattr(
        route, "validate_second_consultation_batch_motive", lambda *_: None
    )
    payload = SecondConsultationBatchPayload(
        search_id="search-1",
        scope="selected",
        decision="liberar",
    )
    return connection, session, payload, targets, eligible, excluded


def test_prepare_batch_rejects_expired_search_before_opening_connection(monkeypatch):
    connection, session, payload, *_ = setup_batch(monkeypatch, audits=None)
    managed_calls = []
    monkeypatch.setattr(
        route, "get_cached_search", lambda *_args, **_kwargs: {"audits": None}
    )
    monkeypatch.setattr(
        route,
        "managed_user_connection",
        lambda *args: managed_calls.append(args) or nullcontext(connection),
    )

    with pytest.raises(HTTPException) as failure:
        route._prepare_second_consultation_batch(payload, "OPS", session)

    assert failure.value.status_code == 409
    assert "pesquisa expirou" in failure.value.detail
    assert managed_calls == []


def test_preview_counts_only_eligible_guides_and_analyses(monkeypatch):
    _, session, payload, *_ = setup_batch(monkeypatch)

    result = route.preview_second_consultation_batch_route(payload, "OPS", session)

    assert result == {
        "pendingGuideCount": 2,
        "pendingAnalysisCount": 1,
        "excludedAnalysisCount": 1,
    }


def test_preview_maps_missing_default_motive_to_conflict(monkeypatch):
    _, session, payload, *_ = setup_batch(monkeypatch)
    monkeypatch.setattr(
        route,
        "validate_second_consultation_batch_motive",
        lambda *_: (_ for _ in ()).throw(ValueError("Motivo padrão ausente.")),
    )

    with pytest.raises(HTTPException) as failure:
        route.preview_second_consultation_batch_route(payload, "OPS", session)

    assert failure.value.status_code == 409
    assert failure.value.detail == "Motivo padrão ausente."


def test_preview_hides_unexpected_failure(monkeypatch):
    _, session, payload, *_ = setup_batch(monkeypatch)
    monkeypatch.setattr(
        route,
        "select_second_consultation_batch_targets",
        lambda *_: (_ for _ in ()).throw(RuntimeError("erro interno")),
    )

    with pytest.raises(HTTPException) as failure:
        route.preview_second_consultation_batch_route(payload, "OPS", session)

    assert failure.value.status_code == 502
    assert (
        failure.value.detail == "Não foi possível calcular as guias pendentes do lote."
    )


def test_start_rejects_changed_pending_count_before_scheduling(monkeypatch):
    _, session, payload, *_ = setup_batch(monkeypatch)
    payload = payload.model_copy(update={"expected_pending_guide_count": 1})
    monkeypatch.setattr(
        route, "start_second_consultation_batch", lambda **_: pytest.fail()
    )

    with pytest.raises(HTTPException) as failure:
        route.start_second_consultation_batch_route(payload, "OPS", session)

    assert failure.value.status_code == 409
    assert "mudou desde a confirmação" in failure.value.detail


@pytest.mark.parametrize(
    ("result_values", "outcome"),
    [
        ({"status": "running", "failedCount": 0, "succeededCount": 0}, "STARTED"),
        ({"status": "completed", "failedCount": 1, "succeededCount": 2}, "PARTIAL"),
        ({"status": "completed", "failedCount": 1, "succeededCount": 0}, "FAILED"),
        ({"status": "completed", "failedCount": 0, "succeededCount": 2}, "SUCCEEDED"),
    ],
)
def test_start_returns_accepted_result_and_audits_aggregate_outcome(
    monkeypatch, result_values, outcome
):
    _, session, payload, targets, eligible, excluded = setup_batch(monkeypatch)
    result = {
        "batchId": "batch-1",
        "totalAnalyses": 3,
        "pendingAnalyses": 1,
        "pendingGuideCount": 2,
        **result_values,
    }
    calls = []
    monkeypatch.setattr(
        route,
        "start_second_consultation_batch",
        lambda **kwargs: calls.append(kwargs) or result,
    )
    monkeypatch.setattr(
        route,
        "record_audit_event",
        lambda *args, **kwargs: calls.append({"event": kwargs}),
    )

    response = route.start_second_consultation_batch_route(payload, "OPS", session)

    assert response == {"accepted": True, **result}
    assert calls[0] == {
        "connection_name": "OPS",
        "session": session,
        "scope": "selected",
        "decision": "liberar",
        "targets": targets,
        "eligible": eligible,
        "preflight_results": excluded,
    }
    assert calls[1]["event"]["outcome"] == outcome
    assert calls[1]["event"]["http_status"] == 202


def test_start_succeeds_even_when_audit_event_cannot_be_recorded(monkeypatch):
    _, session, payload, *_ = setup_batch(monkeypatch)
    monkeypatch.setattr(
        route,
        "start_second_consultation_batch",
        lambda **_: {
            "batchId": "batch-2",
            "status": "running",
            "failedCount": 0,
            "succeededCount": 0,
        },
    )
    monkeypatch.setattr(
        route,
        "record_audit_event",
        lambda *_args, **_kwargs: (_ for _ in ()).throw(RuntimeError("falha de log")),
    )

    response = route.start_second_consultation_batch_route(payload, "OPS", session)

    assert response["accepted"] is True
    assert response["batchId"] == "batch-2"


def test_start_maps_validation_and_unexpected_failures(monkeypatch):
    _, session, payload, *_ = setup_batch(monkeypatch)
    monkeypatch.setattr(
        route,
        "start_second_consultation_batch",
        lambda **_: (_ for _ in ()).throw(ValueError("Lote inválido.")),
    )

    with pytest.raises(HTTPException) as validation_failure:
        route.start_second_consultation_batch_route(payload, "OPS", session)
    assert validation_failure.value.status_code == 409
    assert validation_failure.value.detail == "Lote inválido."

    monkeypatch.setattr(
        route,
        "start_second_consultation_batch",
        lambda **_: (_ for _ in ()).throw(RuntimeError("erro interno")),
    )
    with pytest.raises(HTTPException) as unexpected_failure:
        route.start_second_consultation_batch_route(payload, "OPS", session)
    assert unexpected_failure.value.status_code == 502
    assert (
        unexpected_failure.value.detail
        == "Não foi possível iniciar o lote da Segunda Consulta."
    )


def test_get_progress_scopes_query_to_user_and_establishment(monkeypatch):
    connection, session, *_ = setup_batch(monkeypatch)
    expected = {"batchId": "12345678-1234-5678-1234-567812345678", "status": "running"}
    calls = []
    monkeypatch.setattr(
        route,
        "get_second_consultation_batch_progress",
        lambda *args, **kwargs: calls.append((args, kwargs)) or expected,
    )
    batch_id = UUID(expected["batchId"])

    response = route.get_second_consultation_batch_route(batch_id, "OPS", session)

    assert response == expected
    assert calls[0][0] == (connection, str(batch_id))
    assert calls[0][1] == {
        "connection_name": "OPS",
        "username": "t3590",
        "establishment": 1,
    }
