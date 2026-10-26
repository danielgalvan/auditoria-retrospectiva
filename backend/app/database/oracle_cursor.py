"""Conversão comum dos cursores Oracle para registros indexados por coluna."""

from typing import Any
import oracledb


def cursor_column_names(cursor: Any) -> list[str]:
    description = getattr(cursor, "description", None)
    return [str(column[0]).lower() for column in description or ()]


def cursor_rows(cursor: Any, columns: list[str] | None = None) -> list[dict[str, Any]]:
    if cursor is None:
        return []
    column_names = columns if columns is not None else cursor_column_names(cursor)
    if not column_names:
        return []
    return [dict(zip(column_names, row)) for row in cursor.fetchall()]


def cursor_row(cursor: Any) -> dict[str, Any] | None:
    if cursor is None:
        return None
    columns = cursor_column_names(cursor)
    row = cursor.fetchone()
    if row is None or not columns:
        return None
    return dict(zip(columns, row))


def call_procedure_rows(
    connection: Any, procedure: str, parameters: list[Any]
) -> list[tuple[Any, ...]]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(procedure, [*parameters, output])
        result_cursor = output.getvalue()
        return result_cursor.fetchall()
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()
