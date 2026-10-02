from datetime import datetime

import oracledb

from app.services.internal_audit_message_errors import raise_recipient_access_error
from app.services.oracle_values import scalar_out


def _row_to_message(row, username):
    state = row[3]
    created_at = row[6]
    updated_at = row[7]
    is_author = (row[5] or "").casefold() == (username or "").casefold()
    is_recipient = len(row) > 8 and row[8] == "S"
    read_at = row[9] if len(row) > 9 else None
    recipient_count = row[10] if len(row) > 10 else None
    read_count = row[11] if len(row) > 11 else None
    return {
        "sequence": int(row[0]),
        "replacementSequence": int(row[1]) if row[1] is not None else None,
        "message": row[2] or "",
        "released": state == "S",
        # Registros antigos em T passam a ser exibidos como cancelados durante a migração.
        "cancelled": state in ("C", "T"),
        "author": row[4] or row[5] or "",
        "createdAt": created_at.isoformat() if isinstance(created_at, datetime) else created_at,
        "updatedAt": updated_at.isoformat() if isinstance(updated_at, datetime) else updated_at,
        "canEdit": is_author and state in ("N", "S"),
        "canRelease": is_author and state == "N",
        "canCancel": is_author and state == "S",
        "isAuthor": is_author,
        "isRecipient": is_recipient,
        "readAt": read_at.isoformat() if isinstance(read_at, datetime) else read_at,
        "recipientCount": int(recipient_count) if recipient_count is not None else None,
        "readCount": int(read_count) if read_count is not None else None,
        "canConfirmRead": is_recipient and state == "S" and read_at is None,
        "canViewRecipients": is_author and state in ("S", "C"),
    }


def get_internal_audit_messages(connection, analysis_sequence, username):
    cursor = connection.cursor()
    result_cursor = None
    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER",
            [analysis_sequence, username, result],
        )
        result_cursor = result.getvalue()
        return [_row_to_message(row, username) for row in result_cursor.fetchall()]
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def get_internal_audit_message_pending_count(connection, analysis_sequence, username):
    cursor = connection.cursor()
    try:
        quantity = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER_PENDENCIAS",
            [analysis_sequence, username, quantity],
        )
        value = scalar_out(quantity.getvalue())
        return int(value or 0)
    finally:
        cursor.close()


def get_internal_audit_message_recipients(
    connection, analysis_sequence, sequence, username
):
    cursor = connection.cursor()
    result_cursor = None
    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER_DESTINATARIOS",
            [analysis_sequence, sequence, username, result],
        )
        result_cursor = result.getvalue()
        return [
            {
                "username": row[0],
                "displayName": row[1] or row[0],
                "readAt": row[2].isoformat() if isinstance(row[2], datetime) else row[2],
            }
            for row in result_cursor.fetchall()
        ]
    except oracledb.DatabaseError as error:
        if "ORA-20008" in str(error):
            raise ValueError("Somente o autor pode consultar os destinatários.") from error
        raise
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def get_internal_audit_message_groups(connection, analysis_sequence, username):
    cursor = connection.cursor()
    result_cursor = None
    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER_GRUPOS_DESTINATARIOS",
            [analysis_sequence, username, result],
        )
        result_cursor = result.getvalue()
        groups = []
        seen_ids = set()
        for row in result_cursor.fetchall():
            group_id = int(row[0])
            if group_id in seen_ids:
                continue
            seen_ids.add(group_id)
            groups.append({"id": group_id, "name": str(row[1] or "").strip()})
        return groups
    except oracledb.DatabaseError as error:
        raise_recipient_access_error(error)
        raise
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def get_internal_audit_message_users(connection, analysis_sequence, username):
    cursor = connection.cursor()
    result_cursor = None
    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER_USUARIOS_DESTINATARIOS",
            [analysis_sequence, username, result],
        )
        result_cursor = result.getvalue()
        users = []
        seen_usernames = set()
        for row in result_cursor.fetchall():
            user_name = str(row[0] or "").strip()
            normalized_user_name = user_name.casefold()
            if not user_name or normalized_user_name in seen_usernames:
                continue
            seen_usernames.add(normalized_user_name)
            users.append(
                {"username": user_name, "displayName": str(row[1] or user_name).strip()}
            )
        return users
    except oracledb.DatabaseError as error:
        raise_recipient_access_error(error)
        raise
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()
