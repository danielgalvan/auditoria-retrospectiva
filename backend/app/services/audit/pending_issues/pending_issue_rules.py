def is_audit_finalized(editability: dict) -> bool:
    value = editability.get("isFinalized")
    return value is True or str(value or "").strip().upper() == "S"


class PendingIssuesPreventFinalization(ValueError):
    def __init__(self, pending_count: int):
        self.pending_count = pending_count
        default_message = (
            f"Resolva as {pending_count} "
            f"{'pendência' if pending_count == 1 else 'pendências'} antes de finalizar a análise."
            if pending_count > 0
            else "Resolva as pendências antes de finalizar a análise."
        )
        super().__init__(default_message)
