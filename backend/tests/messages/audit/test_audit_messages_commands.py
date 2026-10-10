import json
from io import StringIO

import oracledb
import pytest
from unittest.mock import Mock, call

from app.services.messages.audit.audit_messages_commands import (
    create_sent_response_for_received_message,
    create_sent_audit_message,
    delete_sent_audit_message,
    send_audit_message,
    update_sent_audit_message,
)


class ProcedureCursor:
    def __init__(self):
        self.called = None
        self.closed = False

    def callproc(self, name, parameters):
        self.called = (name, parameters)

    def close(self):
        self.closed = True


class ProcedureConnection:
    def __init__(self):
        self.cursor_instance = ProcedureCursor()
        self.committed = False

    def cursor(self):
        return self.cursor_instance

    def commit(self):
        self.committed = True


def test_create_response_calls_the_tasy_procedure_with_the_session_context():
    connection = ProcedureConnection()

    create_sent_response_for_received_message(connection, 1365, "t3590", 1)

    assert connection.cursor_instance.called == (
        "INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.RESPONDER",
        [1365, "t3590", 1],
    )
    assert connection.cursor_instance.closed is True


def test_update_and_delete_sent_messages_commit_the_oracle_command():
    update_connection = ProcedureConnection()
    delete_connection = ProcedureConnection()

    update_sent_audit_message(update_connection, 104, {"message": "Teste"}, "t3590")
    delete_sent_audit_message(delete_connection, 104)

    assert update_connection.cursor_instance.called == (
        "INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.ALTERAR",
        [104, '{"message": "Teste"}', "t3590"],
    )
    assert update_connection.committed is True
    assert delete_connection.cursor_instance.called == (
        "INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.EXCLUIR",
        [104],
    )
    assert delete_connection.committed is True


def test_create_sent_message_serializes_payload_commits_and_returns_sequence():
    connection = Mock()
    cursor = Mock()
    sequence = Mock()
    sequence.getvalue.return_value = (305,)
    connection.cursor.return_value = cursor
    cursor.var.return_value = sequence
    data = {"message": "Solicitação", "type": "P"}

    result = create_sent_audit_message(connection, data, "t3590", 4)

    assert result == 305
    cursor.var.assert_called_once_with(int)
    cursor.callproc.assert_called_once_with(
        "INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.CRIAR",
        [json.dumps(data), "t3590", 4, sequence],
    )
    connection.commit.assert_called_once()
    cursor.close.assert_called_once()


def test_create_sent_message_closes_cursor_without_commit_when_oracle_fails():
    connection = Mock()
    cursor = Mock()
    connection.cursor.return_value = cursor
    cursor.callproc.side_effect = oracledb.DatabaseError("ORA-00942: teste")

    with pytest.raises(oracledb.DatabaseError, match="ORA-00942"):
        create_sent_audit_message(
            connection, {"message": "Solicitação"}, "t3590", 4
        )

    connection.commit.assert_not_called()
    cursor.close.assert_called_once()


def test_send_message_returns_transmission_status_and_clob_response():
    connection = Mock()
    cursor = Mock()
    transmission = Mock()
    transmission.getvalue.return_value = [407]
    status = Mock()
    status.getvalue.return_value = "E"
    response = Mock()
    response.getvalue.return_value = StringIO("Mensagem transmitida")
    cursor.var.side_effect = [transmission, status, response]
    connection.cursor.return_value = cursor

    result = send_audit_message(connection, 305, "t3590", 4)

    assert result == {
        "sequence": 305,
        "transmission_sequence": 407,
        "status": "E",
        "response": "Mensagem transmitida",
    }
    assert cursor.var.call_args_list == [
        call(oracledb.DB_TYPE_NUMBER),
        call(oracledb.DB_TYPE_VARCHAR, size=1),
        call(oracledb.DB_TYPE_CLOB),
    ]
    cursor.callproc.assert_called_once_with(
        "INTERFACE_AUDITORIA_MENSAGENS_OPERADORAS_PCK.ENVIAR",
        [305, "t3590", 4, transmission, status, response],
    )
    connection.commit.assert_not_called()
    cursor.close.assert_called_once()


@pytest.mark.parametrize(
    ("oracle_error", "expected_error", "expected_message"),
    [
        (
            "ORA-20001: mensagem não pendente",
            ValueError,
            "Somente mensagens pendentes podem ser enviadas.",
        ),
        ("ORA-00942: erro inesperado", oracledb.DatabaseError, "ORA-00942"),
    ],
)
def test_send_message_maps_pending_validation_and_reraises_other_oracle_errors(
    oracle_error, expected_error, expected_message
):
    connection = Mock()
    cursor = Mock()
    connection.cursor.return_value = cursor
    cursor.callproc.side_effect = oracledb.DatabaseError(oracle_error)

    with pytest.raises(expected_error, match=expected_message):
        send_audit_message(connection, 305, "t3590", 4)

    connection.commit.assert_not_called()
    connection.rollback.assert_not_called()
    cursor.close.assert_called_once()
