FINALIZED_AUDIT_STATUS_CODES = frozenset(
    {"T", "L", "AUDITORIA_TECNICA_FINALIZADA"}
)


def is_audit_finalized(editability: dict) -> bool:
    return str(editability.get("statusCode") or "").strip().upper() in FINALIZED_AUDIT_STATUS_CODES


def ensure_audit_has_no_pending_issues(connection, audit_number: int) -> int:
    from app.services.audit.pending_issues.pending_issues_data import count_pending_issues

    pending_count = count_pending_issues(connection, audit_number)
    if pending_count:
        raise PendingIssuesPreventFinalization(pending_count)
    return pending_count


class PendingIssuesPreventFinalization(ValueError):
    def __init__(self, pending_count: int, message: str | None = None):
        self.pending_count = pending_count
        super().__init__(message or f"Resolva as {pending_count} pendência(s) antes de finalizar a análise.")
