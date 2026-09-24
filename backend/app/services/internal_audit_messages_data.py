from datetime import datetime

import oracledb
from app.services.oracle_values import scalar_out


def _row_to_message(row, username):
    state = row[3]
    created_at = row[6]
    updated_at = row[7]
    is_author = (row[5] or "") == username
    return {
        "sequence": int(row[0]),
        "replacementSequence": int(row[1]) if row[1] is not None else None,
        "message": row[2] or "",
        "released": state == "S",
        "cancelled": state == "C",
        "superseded": state == "T",
        "author": row[4] or row[5] or "",
        "createdAt": (
            created_at.isoformat() if isinstance(created_at, datetime) else created_at
        ),
        "updatedAt": (
            updated_at.isoformat() if isinstance(updated_at, datetime) else updated_at
        ),
        "canEdit": is_author and state in ("N", "S"),
        "canRelease": is_author and state == "N",
        "canDelete": is_author and state == "N",
        "canCancel": is_author and state == "S",
    }


def get_internal_audit_messages(connection, audit_number, username):
    cursor = connection.cursor()
    result_cursor = None
    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER",
            [audit_number, username, result],
        )
        result_cursor = result.getvalue()
        return [_row_to_message(row, username) for row in result_cursor.fetchall()]
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def create_internal_audit_message(connection, audit_number, message, username):
    cursor = connection.cursor()
    try:
        sequence = cursor.var(int)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CRIAR",
            [audit_number, message, username, sequence],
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


def replace_internal_audit_message(connection, audit_number, sequence, message, username):
    cursor = connection.cursor()
    try:
        new_sequence = cursor.var(int)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.SUBSTITUIR",
            [audit_number, sequence, message, username, new_sequence],
        )
        connection.commit()
        value = new_sequence.getvalue()
        return int(scalar_out(value))
    except oracledb.DatabaseError as error:
        connection.rollback()
        if "ORA-20005" in str(error):
            raise ValueError(
                "Somente o autor pode substituir mensagens liberadas."
            ) from error
        raise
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


def cancel_internal_audit_message(connection, audit_number, sequence, username):
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CANCELAR",
            [audit_number, sequence, username],
        )
        connection.commit()
    except oracledb.DatabaseError as error:
        if "ORA-20004" in str(error):
            raise ValueError(
                "Somente o autor pode cancelar mensagens liberadas."
            ) from error
        raise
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
    except oracledb.DatabaseError as error:
        if "ORA-20003" in str(error):
            raise ValueError(
                "Somente o autor pode excluir mensagens em rascunho."
            ) from error
        raise
    finally:
        cursor.close()
