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


def save_occurrence_attachment(
    connection: Any,
    occurrence_sequence: int,
    display_name: str,
    attached_at: date,
    storage_path: str,
    username: str,
) -> int:
    cursor = connection.cursor()
    sequence = cursor.var(oracledb.NUMBER)
    try:
        cursor.callproc(
            "INTERFACE_CADASTRO_OCORRENCIA_PCK.SALVAR_ANEXO",
            [
                occurrence_sequence,
                display_name,
                attached_at,
                storage_path,
                username,
                sequence,
            ],
        )
        saved_sequence = sequence.getvalue()
        if saved_sequence is None:
            raise RuntimeError("O Oracle não retornou a sequência do anexo criado.")
        connection.commit()
        return int(saved_sequence)
    except oracledb.DatabaseError as error:
        connection.rollback()
        _raise_attachment_write_error(error)
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def update_occurrence_attachment(
    connection: Any,
    occurrence_sequence: int,
    attachment_sequence: int,
    display_name: str | None,
    attached_at: date | None,
    storage_path: str | None,
    username: str,
) -> str | None:
    cursor = connection.cursor()
    previous_path = cursor.var(oracledb.DB_TYPE_VARCHAR, size=1020)
    try:
        cursor.callproc(
            "INTERFACE_CADASTRO_OCORRENCIA_PCK.ATUALIZAR_ANEXO",
            [
                occurrence_sequence,
                attachment_sequence,
                display_name,
                attached_at,
                storage_path,
                username,
                previous_path,
            ],
        )
        old_path = previous_path.getvalue()
        connection.commit()
        return old_path
    except oracledb.DatabaseError as error:
        connection.rollback()
        _raise_attachment_write_error(error)
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def delete_occurrence_attachment(
    connection: Any,
    occurrence_sequence: int,
    attachment_sequence: int,
    username: str,
) -> str | None:
    cursor = connection.cursor()
    storage_path = cursor.var(oracledb.DB_TYPE_VARCHAR, size=1020)
    try:
        cursor.callproc(
            "INTERFACE_CADASTRO_OCORRENCIA_PCK.EXCLUIR_ANEXO",
            [occurrence_sequence, attachment_sequence, username, storage_path],
        )
        deleted_path = storage_path.getvalue()
        connection.commit()
        return deleted_path
    except oracledb.DatabaseError as error:
        connection.rollback()
        _raise_attachment_write_error(error)
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def _raise_attachment_write_error(error: Exception) -> None:
    message = str(error)
    if "ORA-20407" in message:
        raise ValueError(
            "O caminho do arquivo excede o limite de 255 caracteres do Tasy."
        ) from error
    if "ORA-20401" in message:
        raise ValueError("Informe dados válidos para incluir o anexo.") from error
    if "ORA-20402" in message:
        raise LookupError("Ocorrência não encontrada no Tasy.") from error
    if "ORA-20403" in message:
        raise ValueError("Informe dados válidos para atualizar o anexo.") from error
    if "ORA-20404" in message:
        raise LookupError("Anexo não encontrado nesta ocorrência.") from error
    if "ORA-20405" in message:
        raise ValueError("Informe dados válidos para excluir o anexo.") from error
    if "ORA-20406" in message:
        raise LookupError("Anexo não encontrado nesta ocorrência.") from error
    raise error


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
