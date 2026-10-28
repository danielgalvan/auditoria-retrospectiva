"""Converte o contexto de acesso para a chamada de log do Tasy."""

from typing import Any

import oracledb


def make_access_record(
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


def call_access_log_procedure(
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
