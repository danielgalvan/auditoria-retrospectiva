from datetime import datetime

import oracledb

from app.services.oracle_values import scalar_out


class NoEligibleMessageRecipientsError(ValueError):
    """A mensagem não pode ser liberada sem destinatários elegíveis."""


def _row_to_message(row, username):
    state = row[3]
    created_at = row[6]
    updated_at = row[7]
    is_author = (row[5] or "").casefold() == (username or "").casefold()
    is_recipient = len(row) > 8 and row[8] == "S"
    read_at = row[9] if len(row) > 9 else None
    return {
        "sequence": int(row[0]),
        "replacementSequence": int(row[1]) if row[1] is not None else None,
        "message": row[2] or "",
        "released": state == "S",
        # Registros antigos em T passam a ser exibidos como cancelados durante a migração.
        "cancelled": state in ("C", "T"),
        "author": row[4] or row[5] or "",
        "createdAt": (
            created_at.isoformat() if isinstance(created_at, datetime) else created_at
        ),
        "updatedAt": (
            updated_at.isoformat() if isinstance(updated_at, datetime) else updated_at
        ),
        "canEdit": is_author and state in ("N", "S"),
        "canRelease": is_author and state == "N",
        "canCancel": is_author and state == "S",
        "isRecipient": is_recipient,
        "readAt": read_at.isoformat() if isinstance(read_at, datetime) else read_at,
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


def create_internal_audit_message(connection, analysis_sequence, message, username):
    cursor = connection.cursor()
    try:
        sequence = cursor.var(int)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CRIAR",
            [analysis_sequence, message, username, sequence],
        )
        connection.commit()
        value = sequence.getvalue()
        return int(scalar_out(value))
    finally:
        cursor.close()


def update_internal_audit_message(
    connection, analysis_sequence, sequence, message, username
):
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.ALTERAR",
            [analysis_sequence, sequence, message, username],
        )
        connection.commit()
    finally:
        cursor.close()


def replace_internal_audit_message(
    connection, analysis_sequence, sequence, message, username
):
    cursor = connection.cursor()
    try:
        new_sequence = cursor.var(int)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.SUBSTITUIR",
            [analysis_sequence, sequence, message, username, new_sequence],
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


def release_internal_audit_message(connection, analysis_sequence, sequence, username):
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.LIBERAR",
            [analysis_sequence, sequence, username],
        )
        connection.commit()
    except oracledb.DatabaseError as error:
        connection.rollback()
        if "ORA-20002" in str(error):
            raise ValueError(
                "Somente o autor pode liberar mensagens em rascunho."
            ) from error
        if "ORA-20006" in str(error):
            raise NoEligibleMessageRecipientsError(
                "Não há destinatários elegíveis nos grupos técnicos desta análise."
            ) from error
        raise
    finally:
        cursor.close()


def cancel_internal_audit_message(connection, analysis_sequence, sequence, username):
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CANCELAR",
            [analysis_sequence, sequence, username],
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


def confirm_internal_audit_message_read(
    connection, analysis_sequence, sequence, username
):
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.CONFIRMAR_LEITURA",
            [analysis_sequence, sequence, username],
        )
        connection.commit()
    except oracledb.DatabaseError as error:
        connection.rollback()
        if "ORA-20007" in str(error):
            raise ValueError(
                "A mensagem não está liberada para leitura ou você não é destinatário."
            ) from error
        raise
    finally:
        cursor.close()


def get_internal_audit_message_recipients(connection, analysis_sequence, sequence, username):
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
                "readAt": (
                    row[2].isoformat() if isinstance(row[2], datetime) else row[2]
                ),
            }
            for row in result_cursor.fetchall()
        ]
    except oracledb.DatabaseError as error:
        if "ORA-20008" in str(error):
            raise ValueError(
                "Somente o autor pode consultar os destinatários."
            ) from error
        raise
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()
