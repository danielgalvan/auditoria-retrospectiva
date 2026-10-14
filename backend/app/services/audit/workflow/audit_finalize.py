from typing import Any

import oracledb

from app.services.audit.pending_issues.pending_issue_rules import (
    PendingIssuesPreventFinalization,
    ensure_audit_has_no_pending_issues,
)


def finalize_audit(
    connection: Any,
    audit_number: int,
    group_number: int,
    username: str,
    establishment: int,
) -> str:
    cursor = None
    try:
        ensure_audit_has_no_pending_issues(connection, audit_number)
        cursor = connection.cursor()
        message = cursor.var(str, size=4000)
        cursor.callproc(
            "INTERFACE_AUDITORIA_ACOES_PCK.FINALIZAR",
            [audit_number, group_number, username, establishment, message],
        )
        connection.commit()
        return str(message.getvalue() or "")
    except oracledb.DatabaseError as error:
        connection.rollback()
        detail = error.args[0] if error.args else None
        if getattr(detail, "code", None) and abs(int(detail.code)) == 20011:
            message_text = str(getattr(detail, "message", "")).strip()
            raise PendingIssuesPreventFinalization(0, message_text) from error
        raise
    except Exception:
        connection.rollback()
        raise
    finally:
        if cursor is not None:
            cursor.close()
