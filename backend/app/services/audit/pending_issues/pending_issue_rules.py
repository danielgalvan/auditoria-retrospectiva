def is_audit_finalized(editability: dict) -> bool:
    value = editability.get("isFinalized")
    return value is True or str(value or "").strip().upper() == "S"


class PendingIssuesPreventFinalization(ValueError):
    def __init__(self, pending_count: int, message: str | None = None):
        self.pending_count = pending_count
        super().__init__(
            message
            or f"Resolva as {pending_count} pendência(s) antes de finalizar a análise."
        )
