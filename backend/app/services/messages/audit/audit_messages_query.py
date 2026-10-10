"""Leituras de mensagens e logs entre operadoras."""

from typing import Any

import oracledb

from app.services.messages.audit.audit_messages_shared import (
    as_text,
    serialize_value,
    validate_message_direction,
)


def get_audit_messages(
    connection: Any,
    audit_number: int,
    account_number: int,
    only_selected_account: bool,
    direction: str,
) -> list[dict[str, Any]]:
    """Retorna mensagens Tasy da conta selecionada ou de toda a análise."""
    validate_message_direction(direction)
    cursor = connection.cursor()
    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.OBTER",
            [
                audit_number,
                account_number,
                "S" if only_selected_account else "N",
                direction,
                result,
            ],
        )
        source = result.getvalue()
        columns = [column[0].lower() for column in source.description]
        return [
            {column: serialize_value(value) for column, value in zip(columns, row)}
            for row in source.fetchall()
        ]
    finally:
        if "source" in locals():
            source.close()
        cursor.close()


def get_audit_message_logs(
    connection: Any, sequence: int, direction: str
) -> list[dict[str, Any]]:
    """Retorna transmissões e logs de um envio ou recebimento."""
    validate_message_direction(direction)
    cursor = connection.cursor()
    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.OBTER_LOGS",
            [sequence, direction, result],
        )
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
                    "sent_at": serialize_value(sent_at),
                    "username": username,
                    "message": message,
                    "logs": [],
                },
            )
            if log_sequence is not None:
                transmission["logs"].append(
                    {
                        "sequence": log_sequence,
                        "logged_at": serialize_value(logged_at),
                        "content": as_text(content),
                    }
                )
        return list(transmissions.values())
    finally:
        if "source" in locals():
            source.close()
        cursor.close()


def get_sent_audit_message_logs(connection: Any, sequence: int) -> list[dict[str, Any]]:
    return get_audit_message_logs(connection, sequence, "sent")


def get_received_audit_message_logs(
    connection: Any, sequence: int
) -> list[dict[str, Any]]:
    return get_audit_message_logs(connection, sequence, "received")
