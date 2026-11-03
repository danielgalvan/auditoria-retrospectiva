"""Acesso Oracle à package de preferências da tabela de auditorias."""

import json
from typing import Any

import oracledb

from app.services.audit.preferences.audit_table_preference_support import (
    _raise_preference_error,
)


def resolve_preference(
    connection: Any,
    preference_code: str,
    context_code: str,
    source_code: str,
    scope_keys: dict[str, str | None],
) -> tuple[str, str, dict[str, Any]] | None:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_PREFERENCIA_AUDITORIA_PCK.OBTER_RESOLVIDA",
            [
                preference_code,
                context_code,
                source_code,
                scope_keys.get("user"),
                scope_keys.get("profile"),
                scope_keys.get("area"),
                output,
            ],
        )
        result_cursor = output.getvalue()
        row = result_cursor.fetchone()
        if row is None:
            return None

        raw_preference = row[4]
        if hasattr(raw_preference, "read"):
            raw_preference = raw_preference.read()
        if isinstance(raw_preference, bytes):
            raw_preference = raw_preference.decode("utf-8")
        parsed_preference = (
            raw_preference
            if isinstance(raw_preference, dict)
            else json.loads(raw_preference)
        )
        if not isinstance(parsed_preference, dict):
            raise ValueError("A preferência armazenada não é um objeto JSON.")

        return (
            str(row[2]).strip().upper(),
            str(row[3]).strip(),
            {
                "preference": parsed_preference,
                "createdBy": row[5],
                "updatedBy": row[6],
                "createdAt": row[7],
                "updatedAt": row[8],
            },
        )
    except oracledb.DatabaseError as error:
        _raise_preference_error(error)
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def save_preference(
    connection: Any,
    preference_code: str,
    scope_code: str,
    scope_key: str,
    serialized_preference: str,
    username: str,
    context_code: str,
) -> Any:
    cursor = connection.cursor()
    try:
        preference_input = cursor.var(oracledb.DB_TYPE_CLOB)
        preference_input.setvalue(0, serialized_preference)
        sequence_output = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_PREFERENCIA_AUDITORIA_PCK.SALVAR",
            [
                preference_code,
                scope_code,
                scope_key,
                preference_input,
                username,
                sequence_output,
                context_code,
            ],
        )
        return sequence_output.getvalue()
    finally:
        cursor.close()


def delete_preference(
    connection: Any,
    preference_code: str,
    scope_code: str,
    scope_key: str,
    context_code: str,
    ignore_missing: bool = False,
) -> bool:
    cursor = connection.cursor()
    try:
        try:
            cursor.callproc(
                "INTERFACE_PREFERENCIA_AUDITORIA_PCK.EXCLUIR",
                [preference_code, scope_code, scope_key, context_code],
            )
        except oracledb.DatabaseError as error:
            if ignore_missing and "ORA-20097" in str(error):
                return False
            raise
        return True
    finally:
        cursor.close()
