"""Registro e expiração de acessos à análise no Tasy."""

from __future__ import annotations

import sqlite3
import time
from typing import Any

from .audit_access_tasy import (
    call_access_log_procedure as _call_access_log_procedure,
    make_access_record as _make_access_record,
)
from .audit_access_maintenance import (
    end_session_accesses as _end_session_accesses,
    expire_stale_accesses as _expire_stale_accesses,
    recover_interrupted_closes as _recover_interrupted_closes,
)
from .audit_access_session import (
    ACCESS_EXPIRATION_SECONDS,
    ACCESS_PRESENCE_DATABASE_ENV,
    ACCESS_SWEEP_INTERVAL_SECONDS,
    AUDIT_ACCESS_MODES_KEY,
    AUDIT_ACCESS_RECORDS_KEY,
    HEARTBEAT_INTERVAL_SECONDS,
    _session_access_key,
    apply_audit_access_mode as _apply_audit_access_mode,
    clear_audit_access_mode,
    get_audit_access_mode as _get_audit_access_mode,
    get_session_audit_access_record,
)
from .audit_access_session import set_audit_access_mode
from .audit_access_presence_store import (
    _claim_close,
    _claim_interrupted_closes,
    _claim_stale_records,
    _get_record_state,
    _mark_closed,
    _restore_open_record_state,
    _save_open_record,
    _touch_open_record,
)
from app.services.auth.session.user_connection import get_user_connection

__all__ = [
    "ACCESS_EXPIRATION_SECONDS",
    "ACCESS_PRESENCE_DATABASE_ENV",
    "ACCESS_SWEEP_INTERVAL_SECONDS",
    "AUDIT_ACCESS_MODES_KEY",
    "AUDIT_ACCESS_RECORDS_KEY",
    "HEARTBEAT_INTERVAL_SECONDS",
    "apply_audit_access_mode",
    "clear_audit_access_mode",
    "end_audit_access",
    "end_session_audit_accesses",
    "expire_stale_audit_accesses",
    "get_audit_access_mode",
    "get_session_audit_access_record",
    "heartbeat_audit_access",
    "recover_interrupted_audit_access_closes",
    "set_audit_access_mode",
    "sqlite3",
    "start_audit_access",
]


def get_audit_access_mode(session: dict[str, Any], audit_number: int) -> str:
    return _get_audit_access_mode(
        session,
        audit_number,
        get_record_state=_get_record_state,
    )


def _refresh_session_access_mode(session: dict[str, Any], audit_number: int) -> None:
    access_type = get_audit_access_mode(session, audit_number)
    if access_type:
        set_audit_access_mode(session, audit_number, access_type)


def apply_audit_access_mode(
    editability: dict[str, Any], session: dict[str, Any], audit_number: int
) -> dict[str, Any]:
    return _apply_audit_access_mode(
        editability,
        session,
        audit_number,
        get_access_mode=get_audit_access_mode,
    )


def start_audit_access(
    db_connection: Any,
    session: dict[str, Any],
    audit_number: int,
    access_type: str,
    responsible_group_sequence: int | None,
    client_id: str,
) -> dict[str, Any]:
    """Registra E e guarda os parâmetros exatos necessários para enviar S."""
    if access_type not in {"A", "V"}:
        raise ValueError("Tipo de acesso inválido.")

    record = _make_access_record(
        session,
        audit_number,
        access_type,
        responsible_group_sequence,
    )
    _call_access_log_procedure(db_connection, record, "E")

    now = time.time()
    try:
        _save_open_record(record, now)
    except Exception:
        # A procedure confirma a transação internamente; compensa uma falha local.
        try:
            _call_access_log_procedure(db_connection, record, "S")
        except Exception:
            pass
        raise

    records = dict(session.get(AUDIT_ACCESS_RECORDS_KEY, {}))
    records[_session_access_key(audit_number, client_id)] = record
    session[AUDIT_ACCESS_RECORDS_KEY] = records
    _refresh_session_access_mode(session, audit_number)
    return {"active": True, "accessType": access_type}


def heartbeat_audit_access(
    session: dict[str, Any],
    audit_number: int,
    client_id: str,
) -> dict[str, Any]:
    """Atualiza presença sem chamar a procedure em cada sinal."""
    record = session.get(AUDIT_ACCESS_RECORDS_KEY, {}).get(
        _session_access_key(audit_number, client_id)
    )
    if not record:
        return {"active": False, "reopened": False}

    state, last_heartbeat = _get_record_state(record)
    now = time.time()
    if state == "OPEN" and last_heartbeat is not None:
        if now - last_heartbeat < ACCESS_EXPIRATION_SECONDS:
            if _touch_open_record(record, now):
                return {"active": True, "reopened": False}
            state, _ = _get_record_state(record)

    if state in {"CLOSING", "RECOVERING"}:
        return {"active": False, "pending": True, "reopened": False}
    if state == "CLOSED_EXPLICIT":
        return {"active": False, "reopened": False}

    if state == "OPEN":
        if not _claim_close(record):
            state, _ = _get_record_state(record)
            if state in {"CLOSING", "RECOVERING"}:
                return {"active": False, "pending": True, "reopened": False}
            if state == "CLOSED_EXPLICIT":
                return {"active": False, "reopened": False}
        else:
            try:
                _call_record_procedure(record, "S")
            except Exception:
                _restore_open_record_state(record)
                raise
            _mark_closed(record, "CLOSED_TIMEOUT")

    _call_record_procedure(record, "E")
    try:
        _save_open_record(record, now)
    except Exception:
        try:
            _call_record_procedure(record, "S")
        except Exception:
            pass
        raise
    return {"active": True, "reopened": True, "accessType": record["access_type"]}


def end_audit_access(
    db_connection: Any,
    session: dict[str, Any],
    audit_number: int,
    client_id: str,
) -> dict[str, Any]:
    """Envia S usando a mesma análise, grupo, tipo e usuário usados em E."""
    records = dict(session.get(AUDIT_ACCESS_RECORDS_KEY, {}))
    record = records.pop(_session_access_key(audit_number, client_id), None)
    if not record:
        _refresh_session_access_mode(session, audit_number)
        return {"closed": False}

    state, _ = _get_record_state(record)
    if state == "OPEN":
        if _claim_close(record):
            try:
                _call_access_log_procedure(db_connection, record, "S")
            except Exception:
                _restore_open_record_state(record)
                raise
            _mark_closed(record, "CLOSED_EXPLICIT")
        else:
            state, _ = _get_record_state(record)
            if state == "OPEN":
                raise RuntimeError(
                    "Não foi possível reservar o encerramento do acesso."
                )
    if state is None:
        _call_access_log_procedure(db_connection, record, "S")
        _mark_closed(record, "CLOSED_EXPLICIT")
    elif state in {"CLOSING", "RECOVERING"}:
        # A rotina de expiração já está fechando o mesmo registro.
        pass
    elif state not in {"OPEN"}:
        _mark_closed(record, "CLOSED_EXPLICIT")

    session[AUDIT_ACCESS_RECORDS_KEY] = records
    _refresh_session_access_mode(session, audit_number)
    return {"closed": True}


def end_session_audit_accesses(session: dict[str, Any]) -> None:
    """Adapta a limpeza de sessão às dependências substituíveis deste módulo."""
    _end_session_accesses(
        session,
        records_key=AUDIT_ACCESS_RECORDS_KEY,
        get_record_state=_get_record_state,
        claim_close=_claim_close,
        mark_closed=_mark_closed,
        restore_open_record_state=_restore_open_record_state,
        new_user_connection=_new_user_connection,
        call_access_log_procedure=_call_access_log_procedure,
        clear_access_mode=clear_audit_access_mode,
    )


def expire_stale_audit_accesses(now: float | None = None) -> int:
    return _expire_stale_accesses(
        now,
        expiration_seconds=ACCESS_EXPIRATION_SECONDS,
        recover_interrupted=recover_interrupted_audit_access_closes,
        claim_stale_records=_claim_stale_records,
        new_user_connection=_new_user_connection,
        call_access_log_procedure=_call_access_log_procedure,
        mark_closed=_mark_closed,
        restore_open_record_state=_restore_open_record_state,
    )


def recover_interrupted_audit_access_closes(now: float | None = None) -> int:
    return _recover_interrupted_closes(
        now,
        sweep_interval_seconds=ACCESS_SWEEP_INTERVAL_SECONDS,
        claim_interrupted_closes=_claim_interrupted_closes,
        new_user_connection=_new_user_connection,
        call_access_log_procedure=_call_access_log_procedure,
        mark_closed=_mark_closed,
        restore_open_record_state=_restore_open_record_state,
    )


def _new_user_connection(record: dict[str, Any]):
    return _ManagedConnection(
        get_user_connection(
            record["connection_name"],
            {
                "username": record["username"],
                "profile_code": record.get("profile_code"),
                "establishment": record["establishment"],
            },
        )
    )


class _ManagedConnection:
    """Adapta o fechamento de conexão Oracle ao protocolo de context manager."""

    def __init__(self, connection: Any):
        self.connection = connection

    def __enter__(self):
        return self.connection

    def __exit__(self, *_exc):
        self.connection.close()


def _call_record_procedure(record: dict[str, Any], action: str) -> None:
    with _new_user_connection(record) as db_connection:
        _call_access_log_procedure(db_connection, record, action)
