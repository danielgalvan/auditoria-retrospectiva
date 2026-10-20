"""Consultas de anexos ligados a uma análise no Tasy."""

from typing import Any
from urllib.parse import parse_qs, unquote, urlsplit

import oracledb

from app.services.attachments.metadata.attachment_formatting import format_attachment_date

def get_attachment_file_name(storage_path: str) -> str:
    parsed = urlsplit(storage_path)
    query = parse_qs(parsed.query, keep_blank_values=True)
    preferred_name = next(
        (
            values[0]
            for key, values in query.items()
            if key.lower() in {"filename", "file_name", "name"} and values
        ),
        "",
    )
    query_name = preferred_name or (unquote(parsed.query) if parsed.query else "")
    path_name = unquote(parsed.path.rsplit("/", 1)[-1])
    file_name = query_name or path_name or "Anexo sem nome"
    return file_name.replace("\\", "/").rsplit("/", 1)[-1][:255]


def get_audit_attachments(connection: Any, audit_number: int) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_ANEXOS_PCK.OBTER_ANEXOS_ANALISE",
            [audit_number, None, result],
        )
        result_cursor = result.getvalue()
        return [
            {
                "sequence": int(row[0]),
                "fileName": (
                    get_attachment_file_name(str(row[2]))
                    if row[2]
                    else "Arquivo sem vínculo"
                ),
                "hasFile": bool(row[2]),
                "attachedAt": format_attachment_date(row[1]),
            }
            for row in result_cursor.fetchall()
        ]
    finally:
        try:
            if result_cursor is not None:
                result_cursor.close()
        finally:
            cursor.close()


def get_audit_attachment_path(
    connection: Any, audit_number: int, attachment_sequence: int
) -> str | None:
    cursor = connection.cursor()
    result_cursor = None
    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_ANEXOS_PCK.OBTER_ANEXOS_ANALISE",
            [audit_number, attachment_sequence, result],
        )
        result_cursor = result.getvalue()
        row = result_cursor.fetchone()
        return str(row[2]) if row and row[2] else None
    finally:
        try:
            if result_cursor is not None:
                result_cursor.close()
        finally:
            cursor.close()
