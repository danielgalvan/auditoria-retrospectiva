"""Helpers comuns aos testes Oracle de mensagens internas."""

import oracledb


def _get_internal_message(cursor, analysis_sequence, username, sequence):
    result = cursor.var(oracledb.CURSOR)
    cursor.callproc(
        "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER",
        [analysis_sequence, username, result],
    )
    source = result.getvalue()
    message = next((row for row in source.fetchall() if row[0] == sequence), None)
    source.close()
    return message


def _get_internal_message_pending_count(cursor, analysis_sequence, username):
    pending_quantity = cursor.var(oracledb.NUMBER)
    received_quantity = cursor.var(oracledb.NUMBER)
    cursor.callproc(
        "INTERFACE_AUDITORIA_MENSAGENS_INTERNAS_PCK.OBTER_CONTAGENS_NOTIFICACAO",
        [analysis_sequence, username, pending_quantity, received_quantity],
    )
    return int(pending_quantity.getvalue() or 0)
