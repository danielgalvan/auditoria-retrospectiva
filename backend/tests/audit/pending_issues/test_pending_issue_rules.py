import pytest

from app.services.audit.pending_issues import pending_issue_rules


@pytest.mark.parametrize(
    "status_code",
    ["T", "L", "AUDITORIA_TECNICA_FINALIZADA", " auditoria_tecnica_finalizada "],
)
def test_is_audit_finalized_recognizes_final_statuses(status_code):
    assert pending_issue_rules.is_audit_finalized({"statusCode": status_code})


def test_is_audit_finalized_does_not_block_intermediate_stages():
    assert not pending_issue_rules.is_audit_finalized(
        {"statusCode": "ETAPA_ANTERIOR_AUDITORIA_TECNICA"}
    )
    assert not pending_issue_rules.is_audit_finalized({"statusCode": "A"})


def test_pending_issue_count_blocks_finalization(monkeypatch):
    monkeypatch.setattr(
        "app.services.audit.pending_issues.pending_issues_data.count_pending_issues",
        lambda *_args: 2,
    )

    with pytest.raises(pending_issue_rules.PendingIssuesPreventFinalization) as error:
        pending_issue_rules.ensure_audit_has_no_pending_issues(object(), 9885)

    assert error.value.pending_count == 2
    assert str(error.value) == "Resolva as 2 pendência(s) antes de finalizar a análise."


def test_no_pending_issues_allows_finalization(monkeypatch):
    monkeypatch.setattr(
        "app.services.audit.pending_issues.pending_issues_data.count_pending_issues",
        lambda *_args: 0,
    )

    assert pending_issue_rules.ensure_audit_has_no_pending_issues(object(), 9885) == 0
