"""Comandos de criação, alteração, exclusão e envio de mensagens."""

import json
from typing import Any

import oracledb

from app.services.messages.audit.audit_messages_shared import as_text
from app.services.common.oracle_values import scalar_out


def update_sent_audit_message(
    connection: Any, sequence: int, data: dict[str, Any], username: str
) -> None:
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.ALTERAR",
            [sequence, json.dumps(data), username],
        )
        connection.commit()
    finally:
        cursor.close()


def delete_sent_audit_message(connection: Any, sequence: int) -> None:
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.EXCLUIR", [sequence]
        )
        connection.commit()
    finally:
        cursor.close()


def create_sent_response_for_received_message(
    connection: Any,
    received_sequence: int,
    username: str,
    establishment: int,
) -> None:
    """Cria, pelo fluxo padrão do Tasy, um envio de resposta ao recebimento."""
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.RESPONDER",
            [received_sequence, username, establishment],
        )
    finally:
        cursor.close()


def send_audit_message(
    connection: Any,
    sequence: int,
    username: str,
    establishment: int,
) -> dict[str, Any]:
    """Envia a mensagem pelo procedimento Oracle que encapsula o fluxo Tasy."""
    cursor = connection.cursor()
    try:
        transmission_output = cursor.var(oracledb.DB_TYPE_NUMBER)
        status_output = cursor.var(oracledb.DB_TYPE_VARCHAR, size=1)
        response_output = cursor.var(oracledb.DB_TYPE_CLOB)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.ENVIAR",
            [
                sequence,
                username,
                establishment,
                transmission_output,
                status_output,
                response_output,
            ],
        )
        return {
            "sequence": sequence,
            "transmission_sequence": int(scalar_out(transmission_output.getvalue())),
            "status": status_output.getvalue(),
            "response": as_text(response_output.getvalue()),
        }
    except oracledb.DatabaseError as error:
        if "ORA-20001" in str(error):
            raise ValueError(
                "Somente mensagens pendentes podem ser enviadas."
            ) from error
        raise
    finally:
        cursor.close()


def create_sent_audit_message(
    connection: Any, data: dict[str, Any], username: str, establishment: int
) -> int:
    cursor = connection.cursor()
    try:
        sequence = cursor.var(int)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.CRIAR",
            [json.dumps(data), username, establishment, sequence],
        )
        connection.commit()
        return int(scalar_out(sequence.getvalue()))
    finally:
        cursor.close()
