from datetime import datetime

import oracledb
from app.services.oracle_values import scalar_out


def _row_to_message(row, username):
    created_at = row[6]
    updated_at = row[7]
    is_author = (row[5] or "") == username
    return {
        "sequence": int(row[0]),
        "accountNumber": int(row[1]),
        "message": row[2] or "",
        "released": row[3] == "S",
        "author": row[4] or row[5] or "",
        "createdAt": (
            created_at.isoformat() if isinstance(created_at, datetime) else created_at
        ),
        "updatedAt": (
            updated_at.isoformat() if isinstance(updated_at, datetime) else updated_at
        ),
        "canEdit": is_author and row[3] == "N",
        "canRelease": is_author and row[3] == "N",
        "canDelete": is_author,
    }


def get_internal_audit_messages(connection, audit_number, account_number, username):
    cursor = connection.cursor()
    result_cursor = None
    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER",
            [audit_number, account_number, username, result],
        )
        result_cursor = result.getvalue()
        return [_row_to_message(row, username) for row in result_cursor.fetchall()]
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def create_internal_audit_message(
    connection, audit_number, account_number, message, username
):
    cursor = connection.cursor()
    try:
        sequence = cursor.var(int)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CRIAR",
            [audit_number, account_number, message, username, sequence],
        )
        connection.commit()
        value = sequence.getvalue()
        return int(scalar_out(value))
    finally:
        cursor.close()


def update_internal_audit_message(
    connection, audit_number, sequence, message, username
):
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.ALTERAR",
            [audit_number, sequence, message, username],
        )
        connection.commit()
    finally:
        cursor.close()


def release_internal_audit_message(connection, audit_number, sequence, username):
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.LIBERAR",
            [audit_number, sequence, username],
        )
        connection.commit()
    finally:
        cursor.close()


def delete_internal_audit_message(connection, audit_number, sequence, username):
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.EXCLUIR",
            [audit_number, sequence, username],
        )
        connection.commit()
    finally:
        cursor.close()
