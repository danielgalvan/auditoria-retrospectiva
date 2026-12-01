import re
from typing import Any

import oracledb

from app.services.audit.pending_issues.pending_issue_rules import (
    PendingIssuesPreventFinalization,
)


def finalize_audit(
    connection: Any,
    audit_number: int,
    group_number: int,
    username: str,
    establishment: int,
    check_tasy_consistency: bool = True,
) -> str:
    cursor = None
    try:
        cursor = connection.cursor()
        message = cursor.var(str, size=4000)
        cursor.callproc(
            "INTERFACE_AUDITORIA_ACOES_PCK.FINALIZAR",
            [
                audit_number,
                group_number,
                username,
                establishment,
                message,
                "S" if check_tasy_consistency else "N",
            ],
        )
        connection.commit()
        return str(message.getvalue() or "")
    except oracledb.DatabaseError as error:
        connection.rollback()
        detail = error.args[0] if error.args else None
        if getattr(detail, "code", None) and abs(int(detail.code)) == 20011:
            message_text = str(getattr(detail, "message", "")).strip()
            pending_match = re.search(
                r"Resolva as\s+(\d+)\s+pendência(?:\(s\)|s)?",
                message_text,
                re.IGNORECASE,
            )
            pending_count = int(pending_match.group(1)) if pending_match else 0
            raise PendingIssuesPreventFinalization(pending_count) from error
        raise
    except Exception:
        connection.rollback()
        raise
    finally:
        if cursor is not None:
            cursor.close()
