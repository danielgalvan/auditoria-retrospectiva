"""Consultas de anexos vinculados ao catálogo de ocorrências."""

import mimetypes
from datetime import date, datetime
from typing import Any

import oracledb

from app.services.attachments.metadata.audit_attachments_data import (
    get_attachment_file_name,
)


def get_occurrence_attachments(
    connection: Any, occurrence_sequence: int
) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_OCORRENCIA_PCK.OBTER_ANEXOS",
            [occurrence_sequence, output],
        )
        result_cursor = output.getvalue()
        return [_map_attachment(row) for row in result_cursor.fetchall()]
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def get_occurrence_attachment_path(
    connection: Any, occurrence_sequence: int, attachment_sequence: int
) -> str | None:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_OCORRENCIA_PCK.OBTER_CAMINHO_ANEXO",
            [occurrence_sequence, attachment_sequence, output],
        )
        result_cursor = output.getvalue()
        row = result_cursor.fetchone()
        return str(row[0]) if row and row[0] else None
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def _map_attachment(row: tuple[Any, ...]) -> dict[str, Any]:
    storage_path = str(row[2] or "")
    storage_file_name = get_attachment_file_name(storage_path) if storage_path else ""
    display_name = str(row[1] or storage_file_name or "Anexo sem nome")
    file_name = storage_file_name or display_name
    return {
        "sequence": int(row[0]),
        "fileName": file_name,
        "displayName": display_name,
        "hasFile": bool(storage_path),
        "mediaType": mimetypes.guess_type(storage_file_name or display_name)[0]
        or "application/octet-stream",
        "uploadedBy": str(row[4] or ""),
        "attachedAt": _format_datetime(row[3]),
    }


def _format_datetime(value: Any) -> str | None:
    return value.isoformat() if isinstance(value, (date, datetime)) else None
