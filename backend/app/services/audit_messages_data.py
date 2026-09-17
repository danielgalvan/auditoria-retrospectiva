"""Consultas das mensagens de auditoria enviadas e recebidas."""

from datetime import date, datetime
import json
from typing import Any

import oracledb
from app.services.oracle_values import scalar_out


MESSAGE_DIRECTIONS = frozenset(("sent", "received"))
MESSAGE_LOG_DIRECTIONS = MESSAGE_DIRECTIONS


def _serialize(value: Any) -> Any:
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    return value


def get_audit_messages(
    connection: Any,
    audit_number: int,
    account_number: int,
    only_selected_account: bool,
    direction: str,
) -> list[dict[str, Any]]:
    """Retorna mensagens Tasy da conta selecionada ou de toda a análise."""
    if direction not in MESSAGE_DIRECTIONS:
        raise ValueError("Direção de mensagem inválida")

    cursor = connection.cursor()
    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc("INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.OBTER", [audit_number, account_number, "S" if only_selected_account else "N", direction, result])
        source = result.getvalue()
        columns = [column[0].lower() for column in source.description]
        return [
            {column: _serialize(value) for column, value in zip(columns, row)}
            for row in source.fetchall()
        ]
    finally:
        if 'source' in locals(): source.close()
        cursor.close()


def get_audit_message_logs(connection: Any, sequence: int, direction: str) -> list[dict[str, Any]]:
    """Retorna transmissões e logs de um envio ou recebimento."""
    if direction not in MESSAGE_LOG_DIRECTIONS:
        raise ValueError("Direção de log inválida")

    cursor = connection.cursor()
    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc("INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.OBTER_LOGS", [sequence, direction, result])
        source = result.getvalue()
        transmissions: dict[int, dict[str, Any]] = {}
        for row in source.fetchall():
            (
                transmission_sequence,
                status,
                sent_at,
                username,
                message,
                log_sequence,
                logged_at,
                content,
            ) = row
            transmission = transmissions.setdefault(
                transmission_sequence,
                {
                    "sequence": transmission_sequence,
                    "status": status,
                    "sent_at": _serialize(sent_at),
                    "username": username,
                    "message": message,
                    "logs": [],
                },
            )
            if log_sequence is not None:
                transmission["logs"].append(
                    {
                        "sequence": log_sequence,
                        "logged_at": _serialize(logged_at),
                        "content": _as_text(content),
                    }
                )
        return list(transmissions.values())
    finally:
        if 'source' in locals(): source.close()
        cursor.close()


def get_sent_audit_message_logs(connection: Any, sequence: int) -> list[dict[str, Any]]:
    return get_audit_message_logs(connection, sequence, "sent")


def get_received_audit_message_logs(connection: Any, sequence: int) -> list[dict[str, Any]]:
    return get_audit_message_logs(connection, sequence, "received")


def update_sent_audit_message(connection: Any, sequence: int, data: dict[str, Any], username: str) -> None:
    cursor = connection.cursor()
    try:
        cursor.callproc("INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.ALTERAR", [sequence, json.dumps(data), username])
        connection.commit()
    finally:
        cursor.close()


def delete_sent_audit_message(connection: Any, sequence: int) -> None:
    cursor = connection.cursor()
    try:
        cursor.callproc("INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.EXCLUIR", [sequence])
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


def _as_text(value: Any) -> str:
    if hasattr(value, "read"):
        return value.read()
    return str(value or "")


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
            [sequence, username, establishment, transmission_output, status_output, response_output],
        )
        return {
            "sequence": sequence,
            "transmission_sequence": int(scalar_out(transmission_output.getvalue())),
            "status": status_output.getvalue(),
            "response": _as_text(response_output.getvalue()),
        }
    except oracledb.DatabaseError as error:
        if "ORA-20001" in str(error):
            raise ValueError("Somente mensagens pendentes podem ser enviadas.") from error
        raise
    finally:
        cursor.close()


def create_sent_audit_message(connection: Any, data: dict[str, Any], username: str, establishment: int) -> int:
    cursor = connection.cursor()
    try:
        sequence = cursor.var(int)
        cursor.callproc("INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.CRIAR", [json.dumps(data), username, establishment, sequence])
        connection.commit()
        return int(scalar_out(sequence.getvalue()))
    finally:
        cursor.close()
