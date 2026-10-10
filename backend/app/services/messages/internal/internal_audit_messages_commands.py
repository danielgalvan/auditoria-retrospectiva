import oracledb

from app.services.messages.internal.internal_audit_message_errors import (
    NoEligibleMessageRecipientsError,
    raise_recipient_access_error,
)
from app.services.common.oracle_values import scalar_out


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
            raise ValueError("Somente o autor pode substituir mensagens liberadas.") from error
        raise
    finally:
        cursor.close()


def release_internal_audit_message(
    connection,
    analysis_sequence,
    sequence,
    username,
    group_id=None,
    recipient_username=None,
):
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.LIBERAR",
            [analysis_sequence, sequence, username, group_id, recipient_username],
        )
        connection.commit()
    except oracledb.DatabaseError as error:
        connection.rollback()
        if "ORA-20002" in str(error):
            raise ValueError("Somente o autor pode liberar mensagens em rascunho.") from error
        raise_recipient_access_error(error)
        if "ORA-20006" in str(error):
            if recipient_username is not None:
                message = "O usuário selecionado não é elegível para receber mensagens desta análise."
            elif group_id is not None:
                message = "Não há usuários elegíveis no grupo selecionado para esta análise."
            else:
                message = "Não há destinatários elegíveis nos grupos desta análise."
            raise NoEligibleMessageRecipientsError(message) from error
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
            raise ValueError("Somente o autor pode cancelar mensagens liberadas.") from error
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
