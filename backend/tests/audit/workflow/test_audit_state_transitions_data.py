from types import SimpleNamespace
from unittest.mock import Mock, call

import pytest

from app.services.audit.workflow.audit_assumption import assume_audit
from app.services.audit.workflow.audit_finalize import finalize_audit
from app.services.audit.workflow import audit_finalize
from app.services.audit.workflow.audit_release import release_audit
from app.services.audit.workflow.audit_undo_finalize import undo_finalize_audit
from app.services.audit.pending_issues.pending_issue_rules import (
    PendingIssuesPreventFinalization,
)


def _connection_and_cursor():
    connection = Mock()
    cursor = Mock()
    connection.cursor.return_value = cursor
    return connection, cursor


@pytest.mark.parametrize(
    ("description_value", "return_type_value", "expected"),
    [
        (
            "Auditoria assumida",
            "S",
            {"description": "Auditoria assumida", "returnType": "S"},
        ),
        (None, None, {"description": "", "returnType": ""}),
    ],
)
def test_assume_audit_calls_package_commits_and_maps_outputs(
    description_value, return_type_value, expected
):
    connection, cursor = _connection_and_cursor()
    description = Mock()
    description.getvalue.return_value = description_value
    return_type = Mock()
    return_type.getvalue.return_value = return_type_value
    cursor.var.side_effect = [description, return_type]

    result = assume_audit(connection, 8355, 61, "t3590")

    assert result == expected
    assert cursor.var.call_args_list == [
        call(str, size=4000),
        call(str, size=4000),
    ]
    cursor.callproc.assert_called_once_with(
        "INTERFACE_AUDITORIA_ACOES_PCK.ASSUMIR",
        [8355, 61, "t3590", description, return_type],
    )
    connection.commit.assert_called_once()
    connection.rollback.assert_not_called()
    cursor.close.assert_called_once()


@pytest.mark.parametrize(
    ("output_value", "expected", "check_tasy_consistency", "expected_flag"),
    [
        ("Análise finalizada", "Análise finalizada", True, "S"),
        (None, "", True, "S"),
        (None, "", False, "N"),
    ],
)
def test_finalize_audit_calls_package_commits_and_returns_message(
    output_value, expected, check_tasy_consistency, expected_flag
):
    connection, cursor = _connection_and_cursor()
    message = Mock()
    message.getvalue.return_value = output_value
    cursor.var.return_value = message

    result = finalize_audit(connection, 8355, 61, "t3590", 4, check_tasy_consistency)

    assert result == expected
    cursor.var.assert_called_once_with(str, size=4000)
    cursor.callproc.assert_called_once_with(
        "INTERFACE_AUDITORIA_ACOES_PCK.FINALIZAR",
        [8355, 61, "t3590", 4, message, expected_flag],
    )
    connection.commit.assert_called_once()
    connection.rollback.assert_not_called()
    cursor.close.assert_called_once()


def test_finalize_audit_translates_oracle_pending_issue_rejection(monkeypatch):
    class FakeOracleDatabaseError(Exception):
        pass

    monkeypatch.setattr(
        audit_finalize.oracledb, "DatabaseError", FakeOracleDatabaseError
    )
    connection, cursor = _connection_and_cursor()
    cursor.callproc.side_effect = FakeOracleDatabaseError(
        SimpleNamespace(
            code=20011,
            message=(
                "ORA-20011: Resolva as 2 pendência(s) antes de finalizar a análise. "
                'ORA-06512: at "TASY.INTERFACE_AUDITORIA_ACOES_PCK", line 23 '
                "ORA-06512: at line 1"
            ),
        )
    )

    with pytest.raises(
        PendingIssuesPreventFinalization,
        match="Resolva as 2 pendências antes de finalizar a análise.",
    ) as raised:
        finalize_audit(connection, 8355, 61, "t3590", 4)

    assert "ORA-" not in str(raised.value)
    assert "TASY." not in str(raised.value)
    connection.cursor.assert_called_once()
    connection.rollback.assert_called_once()
    cursor.close.assert_called_once()


def test_release_audit_calls_package_commits_and_closes_cursor():
    connection, cursor = _connection_and_cursor()

    release_audit(connection, 8772, "t3590", 8355, 4)

    cursor.callproc.assert_called_once_with(
        "INTERFACE_AUDITORIA_ACOES_PCK.DESVINCULAR",
        [8772, "t3590", 8355, 4],
    )
    connection.commit.assert_called_once()
    connection.rollback.assert_not_called()
    cursor.close.assert_called_once()


def test_undo_finalize_audit_calls_package_commits_and_closes_cursor():
    connection, cursor = _connection_and_cursor()

    undo_finalize_audit(connection, 8355, 8772, 61, "t3590", 4)

    cursor.callproc.assert_called_once_with(
        "INTERFACE_AUDITORIA_ACOES_PCK.DESFAZER_FINALIZACAO",
        [8772, 61, "t3590", 8355, 4],
    )
    connection.commit.assert_called_once()
    connection.rollback.assert_not_called()
    cursor.close.assert_called_once()


@pytest.mark.parametrize(
    ("function", "arguments", "rolls_back"),
    [
        (assume_audit, (8355, 61, "t3590"), False),
        (finalize_audit, (8355, 61, "t3590", 4), True),
        (release_audit, (8772, "t3590", 8355, 4), True),
        (undo_finalize_audit, (8355, 8772, 61, "t3590", 4), True),
    ],
)
def test_audit_state_transition_error_closes_cursor_and_rolls_back_as_defined(
    function, arguments, rolls_back
):
    connection, cursor = _connection_and_cursor()
    cursor.callproc.side_effect = RuntimeError("falha na package")

    with pytest.raises(RuntimeError, match="falha na package"):
        function(connection, *arguments)

    connection.commit.assert_not_called()
    if rolls_back:
        connection.rollback.assert_called_once()
    else:
        connection.rollback.assert_not_called()
    cursor.close.assert_called_once()
