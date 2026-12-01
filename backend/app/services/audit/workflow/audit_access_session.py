"""Estado da sessão e modo de acesso às análises abertas pelo usuário."""

from __future__ import annotations

import sqlite3
import time
from typing import Any, Callable

from . import audit_access_presence_store as _presence_store
from .audit_access_presence_store import _get_record_state

AUDIT_ACCESS_RECORDS_KEY = "audit_access_records"
AUDIT_ACCESS_MODES_KEY = "audit_access_modes"
HEARTBEAT_INTERVAL_SECONDS = 10 * 60
ACCESS_EXPIRATION_SECONDS = 30 * 60
ACCESS_SWEEP_INTERVAL_SECONDS = 60
ACCESS_PRESENCE_DATABASE_ENV = _presence_store.ACCESS_PRESENCE_DATABASE_ENV


def _session_access_key(audit_number: int, client_id: str) -> str:
    return f"{int(audit_number)}:{client_id}"


def get_session_audit_access_record(
    session: dict[str, Any], audit_number: int, client_id: str
) -> dict[str, Any] | None:
    return session.get(AUDIT_ACCESS_RECORDS_KEY, {}).get(
        _session_access_key(audit_number, client_id)
    )


def get_audit_access_mode(
    session: dict[str, Any],
    audit_number: int,
    *,
    get_record_state: Callable[
        [dict[str, Any]], tuple[str | None, float | None]
    ] = _get_record_state,
) -> str:
    """Retorna o modo dos registros ainda ativos, sem preservar escolhas expiradas."""
    active_types = []
    timestamp = time.time()
    for record in session.get(AUDIT_ACCESS_RECORDS_KEY, {}).values():
        if record["analysis_sequence"] != int(audit_number):
            continue
        try:
            state, last_heartbeat = get_record_state(record)
        except sqlite3.Error:
            return str(
                session.get(AUDIT_ACCESS_MODES_KEY, {}).get(str(audit_number), "")
            )
        if last_heartbeat is None:
            continue
        heartbeat_age = timestamp - last_heartbeat
        if state == "OPEN" and heartbeat_age < ACCESS_EXPIRATION_SECONDS:
            active_types.append(record["access_type"])
        elif (
            record["access_type"] == "V"
            and state in {"OPEN", "CLOSING", "RECOVERING"}
            and heartbeat_age
            < ACCESS_EXPIRATION_SECONDS + 2 * ACCESS_SWEEP_INTERVAL_SECONDS
        ):
            # Mantém V durante a janela em que o sweeper ainda pode encerrar um acesso expirado.
            active_types.append("V")

    if "V" in active_types:
        return "V"
    if "A" in active_types:
        return "A"
    clear_audit_access_mode(session, audit_number)
    return ""


def set_audit_access_mode(
    session: dict[str, Any], audit_number: int, access_type: str
) -> None:
    modes = dict(session.get(AUDIT_ACCESS_MODES_KEY, {}))
    modes[str(audit_number)] = access_type
    session[AUDIT_ACCESS_MODES_KEY] = modes


def clear_audit_access_mode(session: dict[str, Any], audit_number: int) -> None:
    modes = dict(session.get(AUDIT_ACCESS_MODES_KEY, {}))
    modes.pop(str(audit_number), None)
    session[AUDIT_ACCESS_MODES_KEY] = modes


def _refresh_session_access_mode(session: dict[str, Any], audit_number: int) -> None:
    access_type = get_audit_access_mode(session, audit_number)
    if access_type:
        set_audit_access_mode(session, audit_number, access_type)


def apply_audit_access_mode(
    editability: dict[str, Any],
    session: dict[str, Any],
    audit_number: int,
    *,
    get_access_mode: Callable[[dict[str, Any], int], str] = get_audit_access_mode,
) -> dict[str, Any]:
    """Aplica a decisão de consulta escolhida para esta sessão da interface."""
    if get_access_mode(session, audit_number) != "V":
        return editability
    return {
        **editability,
        "readOnly": True,
        "message": "Esta análise está em modo de visualização.",
        "reasonCode": "MODO_VISUALIZACAO",
    }
