"""Encerramento por logout e recuperação dos acessos expirados/interrompidos."""

from __future__ import annotations

import sqlite3
import time
from typing import Any, Callable


def end_session_accesses(
    session: dict[str, Any],
    *,
    records_key: str,
    get_record_state: Callable[[dict[str, Any]], tuple[str | None, float | None]],
    claim_close: Callable[[dict[str, Any]], bool],
    mark_closed: Callable[[dict[str, Any], str], None],
    restore_open_record_state: Callable[[dict[str, Any]], None],
    new_user_connection: Callable[[dict[str, Any]], Any],
    call_access_log_procedure: Callable[[Any, dict[str, Any], str], None],
    clear_access_mode: Callable[[dict[str, Any], int], None],
) -> None:
    """Fecha os acessos ativos da sessão durante logout ou troca de usuário."""
    records = dict(session.get(records_key, {}))
    if not records:
        return

    audit_numbers = {record["analysis_sequence"] for record in records.values()}
    for record in records.values():
        try:
            state, _ = get_record_state(record)
        except sqlite3.Error:
            state = None

        if state == "OPEN":
            try:
                claimed = claim_close(record)
                if not claimed:
                    state, _ = get_record_state(record)
            except sqlite3.Error:
                state = None
                claimed = False
            if not claimed and state == "OPEN":
                continue
        if state in {"CLOSING", "RECOVERING"}:
            continue

        if state in {"OPEN", None}:
            try:
                with new_user_connection(record) as db_connection:
                    call_access_log_procedure(db_connection, record, "S")
                mark_closed(record, "CLOSED_EXPLICIT")
            except Exception:
                try:
                    restore_open_record_state(record)
                except Exception:
                    pass
        else:
            try:
                mark_closed(record, "CLOSED_EXPLICIT")
            except Exception:
                pass

    session[records_key] = {}
    for audit_number in audit_numbers:
        clear_access_mode(session, audit_number)


def expire_stale_accesses(
    now: float | None = None,
    *,
    expiration_seconds: int,
    recover_interrupted: Callable[[float], int],
    claim_stale_records: Callable[[float], list[dict[str, Any]]],
    new_user_connection: Callable[[dict[str, Any]], Any],
    call_access_log_procedure: Callable[[Any, dict[str, Any], str], None],
    mark_closed: Callable[[dict[str, Any], str], None],
    restore_open_record_state: Callable[[dict[str, Any]], None],
) -> int:
    """Fecha acessos sem heartbeat e tenta novamente fechamentos interrompidos."""
    timestamp = time.time() if now is None else now
    closed_count = recover_interrupted(timestamp)
    expired = claim_stale_records(timestamp - expiration_seconds)
    for record in expired:
        try:
            with new_user_connection(record) as db_connection:
                call_access_log_procedure(db_connection, record, "S")
            mark_closed(record, "CLOSED_TIMEOUT")
            closed_count += 1
        except Exception:
            restore_open_record_state(record)
    return closed_count


def recover_interrupted_closes(
    now: float | None = None,
    *,
    sweep_interval_seconds: int,
    claim_interrupted_closes: Callable[[float], list[dict[str, Any]]],
    new_user_connection: Callable[[dict[str, Any]], Any],
    call_access_log_procedure: Callable[[Any, dict[str, Any], str], None],
    mark_closed: Callable[[dict[str, Any], str], None],
    restore_open_record_state: Callable[[dict[str, Any]], None],
) -> int:
    """Retoma a chamada de saída quando um worker caiu durante o fechamento."""
    timestamp = time.time() if now is None else now
    interrupted = claim_interrupted_closes(timestamp - 2 * sweep_interval_seconds)
    recovered_count = 0
    for record in interrupted:
        try:
            with new_user_connection(record) as db_connection:
                call_access_log_procedure(db_connection, record, "S")
            mark_closed(record, "CLOSED_RECOVERY")
            recovered_count += 1
        except Exception:
            restore_open_record_state(record)
    return recovered_count
