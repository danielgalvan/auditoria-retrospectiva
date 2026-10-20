"""Consultas dos anexos das contas que pertencem a uma análise."""

from typing import Any

import oracledb

from app.services.attachments.metadata.attachment_formatting import format_attachment_date
from app.services.attachments.metadata.audit_attachments_data import get_attachment_file_name


def get_account_attachments(connection: Any, audit_number: int) -> list[dict[str, Any]]:
    rows = _get_account_attachment_rows(connection, audit_number)
    return [
        {
            "sequence": int(row[2]),
            "accountNumber": str(row[0] or ""),
            "fileName": (
                get_attachment_file_name(str(row[1]))
                if row[1]
                else "Arquivo sem vínculo"
            ),
            "hasFile": bool(row[1]),
            "attachedAt": format_attachment_date(row[3]),
        }
        for row in rows
    ]


def get_account_attachment_path(
    connection: Any, audit_number: int, attachment_sequence: int
) -> str | None:
    rows = _get_account_attachment_rows(connection, audit_number, attachment_sequence)
    return str(rows[0][1]) if rows and rows[0][1] else None


def _get_account_attachment_rows(
    connection: Any, audit_number: int, attachment_sequence: int | None = None
) -> list[tuple[Any, ...]]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_ANEXOS_PCK.OBTER_ANEXOS_CONTAS_ANALISE",
            [audit_number, attachment_sequence, result],
        )
        result_cursor = result.getvalue()
        return result_cursor.fetchall()
    finally:
        try:
            if result_cursor is not None:
                result_cursor.close()
        finally:
            cursor.close()
