"""Persistência local da presença e do estado de encerramento dos acessos."""

from __future__ import annotations

import os
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path
from typing import Any

ACCESS_PRESENCE_DATABASE_ENV = "AUDIT_ACCESS_PRESENCE_DB_PATH"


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


def _connect(path: Path | None = None) -> sqlite3.Connection:
    connection = sqlite3.connect(path or _database_path(), timeout=30)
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
