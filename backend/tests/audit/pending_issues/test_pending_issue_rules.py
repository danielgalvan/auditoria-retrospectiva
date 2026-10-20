import pytest

from app.services.audit.pending_issues import pending_issue_rules


@pytest.mark.parametrize(
    "oracle_flag",
    [True, "S", " s "],
)
def test_is_audit_finalized_uses_the_oracle_decision(oracle_flag):
    assert pending_issue_rules.is_audit_finalized({"isFinalized": oracle_flag})


@pytest.mark.parametrize("oracle_flag", [None, False, "N", "", "ETAPA_ANTERIOR_AUDITORIA_TECNICA"])
def test_is_audit_finalized_does_not_interpret_status_codes_in_python(oracle_flag):
    assert not pending_issue_rules.is_audit_finalized(
        {"isFinalized": oracle_flag, "statusCode": "T"}
    )
