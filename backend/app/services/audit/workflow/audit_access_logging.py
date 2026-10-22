"""Registro e expiração de acessos à análise no Tasy."""

from __future__ import annotations

import os
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path
from typing import Any

import oracledb

from app.services.auth.session.user_connection import get_user_connection

AUDIT_ACCESS_RECORDS_KEY = "audit_access_records"
AUDIT_ACCESS_MODES_KEY = "audit_access_modes"
HEARTBEAT_INTERVAL_SECONDS = 10 * 60
ACCESS_EXPIRATION_SECONDS = 30 * 60
ACCESS_SWEEP_INTERVAL_SECONDS = 60
ACCESS_PRESENCE_DATABASE_ENV = "AUDIT_ACCESS_PRESENCE_DB_PATH"


def _session_access_key(audit_number: int, client_id: str) -> str:
    return f"{int(audit_number)}:{client_id}"


def get_session_audit_access_record(
    session: dict[str, Any], audit_number: int, client_id: str
) -> dict[str, Any] | None:
    return session.get(AUDIT_ACCESS_RECORDS_KEY, {}).get(
        _session_access_key(audit_number, client_id)
    )


def get_audit_access_mode(session: dict[str, Any], audit_number: int) -> str:
    """Retorna o modo dos registros ainda ativos, sem preservar escolhas expiradas."""
    active_types = []
    timestamp = time.time()
    for record in session.get(AUDIT_ACCESS_RECORDS_KEY, {}).values():
        if record["analysis_sequence"] != int(audit_number):
            continue
        try:
            state, last_heartbeat = _get_record_state(record)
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
    editability: dict[str, Any], session: dict[str, Any], audit_number: int
) -> dict[str, Any]:
    """Aplica a decisão de consulta escolhida para esta sessão da interface."""
    if get_audit_access_mode(session, audit_number) != "V":
        return editability
    return {
        **editability,
        "readOnly": True,
        "message": "Esta análise está em modo de visualização.",
        "reasonCode": "MODO_VISUALIZACAO",
    }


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
    """Encerra os acessos da sessão durante logout ou substituição de login."""
    records = dict(session.get(AUDIT_ACCESS_RECORDS_KEY, {}))
    if not records:
        return

    audit_numbers = {record["analysis_sequence"] for record in records.values()}
    for record in records.values():
        try:
            state, _ = _get_record_state(record)
        except sqlite3.Error:
            state = None

        if state == "OPEN":
            try:
                claimed = _claim_close(record)
                if not claimed:
                    state, _ = _get_record_state(record)
            except sqlite3.Error:
                state = None
                claimed = False
            if not claimed and state == "OPEN":
                continue
        if state in {"CLOSING", "RECOVERING"}:
            continue

        if state in {"OPEN", None}:
            try:
                with _new_user_connection(record) as db_connection:
                    _call_access_log_procedure(db_connection, record, "S")
                _mark_closed(record, "CLOSED_EXPLICIT")
            except Exception:
                try:
                    _restore_open_record_state(record)
                except Exception:
                    pass
        else:
            try:
                _mark_closed(record, "CLOSED_EXPLICIT")
            except Exception:
                pass
    session[AUDIT_ACCESS_RECORDS_KEY] = {}
    for audit_number in audit_numbers:
        clear_audit_access_mode(session, audit_number)


def expire_stale_audit_accesses(now: float | None = None) -> int:
    """Fecha registros sem heartbeat há 30 minutos; pode ser executada em worker."""
    timestamp = time.time() if now is None else now
    closed_count = recover_interrupted_audit_access_closes(timestamp)
    expired = _claim_stale_records(timestamp - ACCESS_EXPIRATION_SECONDS)
    for record in expired:
        try:
            with _new_user_connection(record) as db_connection:
                _call_access_log_procedure(db_connection, record, "S")
            _mark_closed(record, "CLOSED_TIMEOUT")
            closed_count += 1
        except Exception:
            # Mantém o estado aberto para uma nova tentativa no próximo ciclo.
            _restore_open_record_state(record)
    return closed_count


def recover_interrupted_audit_access_closes(now: float | None = None) -> int:
    """Refaz a saída de um registro cujo processo caiu durante o fechamento."""
    timestamp = time.time() if now is None else now
    interrupted = _claim_interrupted_closes(
        timestamp - 2 * ACCESS_SWEEP_INTERVAL_SECONDS
    )
    recovered_count = 0
    for record in interrupted:
        try:
            with _new_user_connection(record) as db_connection:
                _call_access_log_procedure(db_connection, record, "S")
            _mark_closed(record, "CLOSED_RECOVERY")
            recovered_count += 1
        except Exception:
            _restore_open_record_state(record)
    return recovered_count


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


def _make_access_record(
    session: dict[str, Any],
    audit_number: int,
    access_type: str,
    responsible_group_sequence: int | None,
) -> dict[str, Any]:
    return {
        "connection_name": session["connection"],
        "analysis_sequence": int(audit_number),
        "group_sequence": (
            int(responsible_group_sequence)
            if responsible_group_sequence is not None
            else None
        ),
        "access_type": access_type,
        "username": str(session.get("username") or "").strip(),
        "establishment": int(session.get("establishment", 1)),
        "profile_code": session.get("profile_code"),
    }


def _call_access_log_procedure(
    db_connection: Any, record: dict[str, Any], action: str
) -> None:
    cursor = db_connection.cursor()
    try:
        log_sequence = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "PLS_GRAVAR_LOG_ACESSO_ANALISE",
            [
                record["analysis_sequence"],
                record["group_sequence"],
                record["access_type"],
                action,
                record["username"],
                record["establishment"],
                log_sequence,
            ],
        )
    finally:
        cursor.close()


def _call_record_procedure(record: dict[str, Any], action: str) -> None:
    with _new_user_connection(record) as db_connection:
        _call_access_log_procedure(db_connection, record, action)


def _database_path() -> Path:
    configured = os.getenv(ACCESS_PRESENCE_DATABASE_ENV)
    if configured:
        path = Path(configured)
    else:
        application_data = os.getenv("LOCALAPPDATA") or os.getenv("XDG_DATA_HOME")
        data_directory = (
            Path(application_data)
            if application_data
            else Path.home() / ".local" / "share"
        )
        path = (
            data_directory / "AuditoriaRetrospectiva" / "audit-access-presence.sqlite3"
        )
    path.parent.mkdir(parents=True, exist_ok=True)
    return path


def _connect() -> sqlite3.Connection:
    connection = sqlite3.connect(_database_path(), timeout=30)
    connection.row_factory = sqlite3.Row
    connection.execute(
        """
        CREATE TABLE IF NOT EXISTS audit_access_presence (
            connection_name TEXT NOT NULL,
            analysis_sequence INTEGER NOT NULL,
            username_key TEXT NOT NULL,
            username TEXT NOT NULL,
            group_key TEXT NOT NULL,
            group_sequence INTEGER,
            access_type TEXT NOT NULL,
            establishment INTEGER NOT NULL,
            profile_code INTEGER,
            last_heartbeat REAL NOT NULL,
            state TEXT NOT NULL,
            closing_since REAL,
            PRIMARY KEY (
                connection_name,
                analysis_sequence,
                username_key,
                group_key,
                access_type
            )
        )
        """
    )
    columns = {
        row["name"]
        for row in connection.execute("PRAGMA table_info(audit_access_presence)")
    }
    if "closing_since" not in columns:
        connection.execute(
            "ALTER TABLE audit_access_presence ADD COLUMN closing_since REAL"
        )
    return connection


@contextmanager
def _managed_connection():
    connection = _connect()
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def _record_where(record: dict[str, Any]) -> tuple[Any, ...]:
    group_key = (
        "" if record["group_sequence"] is None else str(record["group_sequence"])
    )
    return (
        record["connection_name"],
        record["analysis_sequence"],
        record["username"].upper(),
        group_key,
        record["access_type"],
    )


def _save_open_record(record: dict[str, Any], last_heartbeat: float) -> None:
    with _managed_connection() as connection:
        connection.execute(
            """
            INSERT INTO audit_access_presence (
                connection_name, analysis_sequence, username_key, username,
                group_key, group_sequence, access_type, establishment, profile_code,
                last_heartbeat, state, closing_since
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', NULL)
            ON CONFLICT (
                connection_name, analysis_sequence, username_key, group_key, access_type
            ) DO UPDATE SET
                username = excluded.username,
                group_sequence = excluded.group_sequence,
                establishment = excluded.establishment,
                profile_code = excluded.profile_code,
                last_heartbeat = excluded.last_heartbeat,
                state = 'OPEN',
                closing_since = NULL
            """,
            (
                record["connection_name"],
                record["analysis_sequence"],
                record["username"].upper(),
                record["username"],
                ""
                if record["group_sequence"] is None
                else str(record["group_sequence"]),
                record["group_sequence"],
                record["access_type"],
                record["establishment"],
                record.get("profile_code"),
                last_heartbeat,
            ),
        )


def _get_record_state(record: dict[str, Any]) -> tuple[str | None, float | None]:
    with _managed_connection() as connection:
        row = connection.execute(
            """
            SELECT state, last_heartbeat FROM audit_access_presence
            WHERE connection_name = ? AND analysis_sequence = ? AND username_key = ?
              AND group_key = ? AND access_type = ?
            """,
            _record_where(record),
        ).fetchone()
    return (row["state"], row["last_heartbeat"]) if row else (None, None)


def _touch_open_record(record: dict[str, Any], timestamp: float) -> bool:
    with _managed_connection() as connection:
        cursor = connection.execute(
            """
            UPDATE audit_access_presence SET last_heartbeat = ?
            WHERE connection_name = ? AND analysis_sequence = ? AND username_key = ?
              AND group_key = ? AND access_type = ? AND state = 'OPEN'
            """,
            (timestamp, *_record_where(record)),
        )
        return cursor.rowcount == 1


def _claim_close(record: dict[str, Any]) -> bool:
    with _managed_connection() as connection:
        cursor = connection.execute(
            """
            UPDATE audit_access_presence SET state = 'CLOSING', closing_since = ?
            WHERE connection_name = ? AND analysis_sequence = ? AND username_key = ?
              AND group_key = ? AND access_type = ? AND state = 'OPEN'
            """,
            (time.time(), *_record_where(record)),
        )
        return cursor.rowcount == 1


def _mark_closed(record: dict[str, Any], state: str) -> None:
    with _managed_connection() as connection:
        connection.execute(
            """
            UPDATE audit_access_presence SET state = ?, closing_since = NULL
            WHERE connection_name = ? AND analysis_sequence = ? AND username_key = ?
              AND group_key = ? AND access_type = ?
            """,
            (state, *_record_where(record)),
        )


def _restore_open_record_state(record: dict[str, Any]) -> None:
    with _managed_connection() as connection:
        connection.execute(
            """
            UPDATE audit_access_presence SET state = 'OPEN', closing_since = NULL
            WHERE connection_name = ? AND analysis_sequence = ? AND username_key = ?
              AND group_key = ? AND access_type = ?
              AND state IN ('CLOSING', 'RECOVERING')
            """,
            _record_where(record),
        )


def _claim_stale_records(cutoff: float) -> list[dict[str, Any]]:
    with _managed_connection() as connection:
        connection.execute("BEGIN IMMEDIATE")
        rows = connection.execute(
            """
            SELECT * FROM audit_access_presence
            WHERE state = 'OPEN' AND last_heartbeat <= ?
            """,
            (cutoff,),
        ).fetchall()
        if rows:
            connection.executemany(
                """
                UPDATE audit_access_presence SET state = 'CLOSING', closing_since = ?
                WHERE connection_name = ? AND analysis_sequence = ?
                  AND username_key = ? AND group_key = ? AND access_type = ?
                  AND state = 'OPEN'
                """,
                [
                    (
                        time.time(),
                        row["connection_name"],
                        row["analysis_sequence"],
                        row["username_key"],
                        row["group_key"],
                        row["access_type"],
                    )
                    for row in rows
                ],
            )
        return [dict(row) for row in rows]


def _claim_interrupted_closes(cutoff: float) -> list[dict[str, Any]]:
    with _managed_connection() as connection:
        connection.execute("BEGIN IMMEDIATE")
        rows = connection.execute(
            """
            SELECT * FROM audit_access_presence
            WHERE state = 'CLOSING' AND closing_since <= ?
            """,
            (cutoff,),
        ).fetchall()
        if rows:
            connection.executemany(
                """
                UPDATE audit_access_presence SET state = 'RECOVERING', closing_since = ?
                WHERE connection_name = ? AND analysis_sequence = ?
                  AND username_key = ? AND group_key = ? AND access_type = ?
                  AND state = 'CLOSING' AND closing_since <= ?
                """,
                [
                    (
                        time.time(),
                        row["connection_name"],
                        row["analysis_sequence"],
                        row["username_key"],
                        row["group_key"],
                        row["access_type"],
                        cutoff,
                    )
                    for row in rows
                ],
            )
        return [dict(row) for row in rows]
