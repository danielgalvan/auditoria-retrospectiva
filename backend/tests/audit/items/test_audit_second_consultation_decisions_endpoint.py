from contextlib import nullcontext

from fastapi import HTTPException
import pytest

from app.routers.audit.items import audit_second_consultation_decisions as route
from app.schemas.audit.second_consultation_decisions import (
    SecondConsultationDecisionPayload,
)
from app.services.audit.pending_issues.pending_issue_rules import (
    PendingIssuesPreventFinalization,
)


def setup_connection(monkeypatch):
    connection = object()
    session = {"username": "t3590", "establishment": 1}
    monkeypatch.setattr(
        route, "managed_user_connection", lambda *_: nullcontext(connection)
    )
    return connection, session


def test_get_decision_checks_access_and_returns_saved_guide_decision(monkeypatch):
    connection, session = setup_connection(monkeypatch)
    access_calls = []
    expected = {"decision": "liberar", "complement": "ok"}
    monkeypatch.setattr(
        route,
        "_ensure_second_consultation_access",
        lambda *args: access_calls.append(args),
    )
    monkeypatch.setattr(route, "get_second_consultation_decision", lambda *_: expected)

    result = route.get_audit_second_consultation_decision(5848, 443, "OPS", session)

    assert result == expected
    assert access_calls == [(connection, 5848, "OPS", session)]


def test_sem_acao_saves_without_applying_items_or_finalizing(monkeypatch):
    connection, session = setup_connection(monkeypatch)
    events = []
    monkeypatch.setattr(route, "_ensure_second_consultation_access", lambda *_: {})
    monkeypatch.setattr(
        route,
        "save_second_consultation_decision",
        lambda *_: {"decision": "sem_acao", "complement": ""},
    )
    monkeypatch.setattr(
        route, "apply_second_consultation_item_decision", lambda *_: pytest.fail()
    )
    monkeypatch.setattr(
        route, "finalize_audit", lambda *_args, **_kwargs: pytest.fail()
    )
    monkeypatch.setattr(
        route,
        "record_audit_event",
        lambda *args, **kwargs: events.append((args, kwargs)),
    )

    result = route.save_audit_second_consultation_decision(
        5848,
        SecondConsultationDecisionPayload(nr_seq_guia=443, decision="sem_acao"),
        "OPS",
        session,
    )

    assert result == {
        "decision": "sem_acao",
        "complement": "",
        "processedItems": 0,
        "groupFinalized": False,
    }
    assert events[0][1]["action"] == "second_consultation_sem_acao"
    assert events[0][1]["http_status"] == 200


def test_glosar_applies_items_saves_decision_and_finalizes_group(monkeypatch):
    connection, session = setup_connection(monkeypatch)
    calls = []
    events = []
    monkeypatch.setattr(
        route,
        "_ensure_second_consultation_access",
        lambda *_: {"responsibleGroup": 203},
    )
    monkeypatch.setattr(
        route,
        "apply_second_consultation_item_decision",
        lambda *args: calls.append(("apply", args)) or 6,
    )
    monkeypatch.setattr(
        route,
        "save_second_consultation_decision",
        lambda *args: calls.append(("save", args)) or {"decision": "glosar"},
    )
    monkeypatch.setattr(
        route,
        "finalize_audit",
        lambda *args, **kwargs: calls.append(("finalize", args, kwargs)),
    )
    monkeypatch.setattr(
        route,
        "clear_start_analysis_decision",
        lambda *args: calls.append(("clear", args)),
    )
    monkeypatch.setattr(
        route,
        "record_audit_event",
        lambda *args, **kwargs: events.append(kwargs),
    )

    result = route.save_audit_second_consultation_decision(
        5848,
        SecondConsultationDecisionPayload(
            nr_seq_guia=443, decision="glosar", complement="motivo"
        ),
        "OPS",
        session,
    )

    assert result == {"decision": "glosar", "processedItems": 6, "groupFinalized": True}
    assert [call[0] for call in calls] == ["apply", "save", "finalize", "clear"]
    assert calls[0][1][1:] == (5848, 443, "glosar", "motivo", "t3590", session, 203, 1)
    assert calls[2][2]["check_tasy_consistency"] is False
    assert calls[3][1] == (session, 5848)
    assert events[0]["action"] == "second_consultation_glosar"
    assert events[0]["details"]["processed_items"] == 6


def test_decision_rejects_when_responsible_group_is_missing(monkeypatch):
    setup_connection(monkeypatch)
    monkeypatch.setattr(route, "_ensure_second_consultation_access", lambda *_: {})

    with pytest.raises(HTTPException) as failure:
        route.save_audit_second_consultation_decision(
            5848,
            SecondConsultationDecisionPayload(nr_seq_guia=443, decision="liberar"),
            "OPS",
            {"username": "t3590"},
        )

    assert failure.value.status_code == 409
    assert "grupo atual" in failure.value.detail


def test_decision_maps_item_validation_error_to_conflict(monkeypatch):
    setup_connection(monkeypatch)
    monkeypatch.setattr(
        route,
        "_ensure_second_consultation_access",
        lambda *_: {"responsibleGroup": 203},
    )
    monkeypatch.setattr(
        route,
        "apply_second_consultation_item_decision",
        lambda *_: (_ for _ in ()).throw(ValueError("Motivo padrão não configurado.")),
    )

    with pytest.raises(HTTPException) as failure:
        route.save_audit_second_consultation_decision(
            5848,
            SecondConsultationDecisionPayload(nr_seq_guia=443, decision="liberar"),
            "OPS",
            {"username": "t3590"},
        )

    assert failure.value.status_code == 409
    assert failure.value.detail == "Motivo padrão não configurado."


def test_pending_finalization_returns_open_issues_and_keeps_decision_applied(
    monkeypatch,
):
    setup_connection(monkeypatch)
    monkeypatch.setattr(
        route,
        "_ensure_second_consultation_access",
        lambda *_: {"responsibleGroup": 203},
    )
    monkeypatch.setattr(route, "apply_second_consultation_item_decision", lambda *_: 2)
    monkeypatch.setattr(
        route, "save_second_consultation_decision", lambda *_: {"decision": "liberar"}
    )
    monkeypatch.setattr(
        route,
        "finalize_audit",
        lambda *_args, **_kwargs: (_ for _ in ()).throw(
            PendingIssuesPreventFinalization(2)
        ),
    )
    monkeypatch.setattr(
        route,
        "get_pending_issues",
        lambda *_: [
            {
                "accountNumber": "28740",
                "procedureAccountId": "36975",
                "title": "CID pendente",
                "text": "Informe o CID.",
                "resolved": False,
            },
            {"accountNumber": "28741", "title": "Resolvida", "resolved": True},
        ],
    )
    monkeypatch.setattr(
        route, "record_audit_event", lambda *_args, **_kwargs: pytest.fail()
    )

    with pytest.raises(HTTPException) as failure:
        route.save_audit_second_consultation_decision(
            5848,
            SecondConsultationDecisionPayload(nr_seq_guia=443, decision="liberar"),
            "OPS",
            {"username": "t3590"},
        )

    assert failure.value.status_code == 409
    assert "1 pendência em aberto" in failure.value.detail
    assert "28740, item 36975: CID pendente — Informe o CID." in failure.value.detail
    assert "Resolvida" not in failure.value.detail


def test_pending_message_truncates_long_details_and_limits_preview_to_five(monkeypatch):
    setup_connection(monkeypatch)
    monkeypatch.setattr(
        route,
        "_ensure_second_consultation_access",
        lambda *_: {"responsibleGroup": 203},
    )
    monkeypatch.setattr(route, "apply_second_consultation_item_decision", lambda *_: 1)
    monkeypatch.setattr(
        route, "save_second_consultation_decision", lambda *_: {"decision": "liberar"}
    )
    monkeypatch.setattr(
        route,
        "finalize_audit",
        lambda *_args, **_kwargs: (_ for _ in ()).throw(
            route.PendingIssuesPreventFinalization(7)
        ),
    )
    monkeypatch.setattr(
        route,
        "get_pending_issues",
        lambda *_: [
            {
                "accountNumber": str(index),
                "procedureAccountId": str(index),
                "title": f"Pendência {index}",
                "text": "x" * 250,
                "resolved": False,
            }
            for index in range(7)
        ],
    )
    monkeypatch.setattr(
        route, "record_audit_event", lambda *_args, **_kwargs: pytest.fail()
    )

    with pytest.raises(HTTPException) as failure:
        route.save_audit_second_consultation_decision(
            5848,
            SecondConsultationDecisionPayload(nr_seq_guia=443, decision="liberar"),
            "OPS",
            {"username": "t3590"},
        )

    message = failure.value.detail
    assert failure.value.status_code == 409
    assert message.startswith(
        "A decisão foi aplicada aos itens, mas o grupo não foi finalizado porque há 7 pendências"
    )
    assert "x" * 240 + "…" in message
    assert "Pendência 5" not in message
    assert "Mais 2 pendência(s)" in message
    assert message.endswith("Resolva-as e salve novamente para finalizar o grupo.")


def test_finalize_unexpected_failure_returns_generic_gateway_error(monkeypatch):
    setup_connection(monkeypatch)
    monkeypatch.setattr(
        route,
        "_ensure_second_consultation_access",
        lambda *_: {"responsibleGroup": 203},
    )
    monkeypatch.setattr(route, "apply_second_consultation_item_decision", lambda *_: 1)
    monkeypatch.setattr(
        route, "save_second_consultation_decision", lambda *_: {"decision": "glosar"}
    )
    monkeypatch.setattr(
        route,
        "finalize_audit",
        lambda *_args, **_kwargs: (_ for _ in ()).throw(
            RuntimeError("erro Oracle interno")
        ),
    )

    with pytest.raises(HTTPException) as failure:
        route.save_audit_second_consultation_decision(
            5848,
            SecondConsultationDecisionPayload(nr_seq_guia=443, decision="glosar"),
            "OPS",
            {"username": "t3590"},
        )

    assert failure.value.status_code == 502
    assert "Atualize a ficha" in failure.value.detail
    assert "erro Oracle interno" not in failure.value.detail
